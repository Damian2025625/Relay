import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getAccess } from "@/lib/permissions";
import { completeAI } from "@/lib/ai";
import { RELAY_KNOWLEDGE } from "@/lib/relay-knowledge";

export async function POST(request) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { messages = [], workspaceId, boardId } = await request.json();

    if (!Array.isArray(messages) || messages.length === 0) {
      return NextResponse.json({ error: "Messages array is required." }, { status: 400 });
    }

    // The model has no idea what "today" is unless we tell it, so it hedges on
    // due/overdue questions ("if today is past 8/29..."). Resolve every due date
    // against today here and hand it over as a fact instead of date math.
    const now = new Date();
    const today = new Date(now);
    today.setHours(0, 0, 0, 0);
    const DAY_MS = 24 * 60 * 60 * 1000;
    const todayLabel = now.toLocaleDateString(undefined, {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    });

    function formatDue(dueDate) {
      if (!dueDate) return { date: "No due date", status: "NO DUE DATE" };
      const d = new Date(dueDate);
      d.setHours(0, 0, 0, 0);
      // Build the date locally: toISOString() would shift it across timezones.
      const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
        d.getDate()
      ).padStart(2, "0")}`;
      const diff = Math.round((d.getTime() - today.getTime()) / DAY_MS);
      if (diff < 0) {
        const n = Math.abs(diff);
        return { date, status: `OVERDUE by ${n} day${n === 1 ? "" : "s"}` };
      }
      if (diff === 0) return { date, status: "DUE TODAY" };
      if (diff === 1) return { date, status: "DUE TOMORROW" };
      return { date, status: `due in ${diff} days` };
    }

    // 1. Fetch user context
    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { name: true, email: true },
    });

    // 2. Fetch workspace / board context if provided
    let contextSummary = `Today's date: ${todayLabel}\nUser: ${
      user?.name || user?.email || "Team member"
    }\n`;

    if (workspaceId) {
      // Authorize the client-supplied ids before they reach the prompt:
      // otherwise any signed-in user could load another tenant's workspace
      // name, board list and up to 60 tasks into the AI context and read
      // them straight back out of the reply.
      const access = await getAccess(workspaceId, session.userId);
      if (!access) {
        return NextResponse.json({ error: "Not found." }, { status: 404 });
      }

      const workspace = await prisma.workspace.findUnique({
        where: { id: workspaceId },
        select: {
          name: true,
          boards: {
            where: { archived: false },
            select: { id: true, name: true, emoji: true },
          },
        },
      });

      if (workspace) {
        contextSummary += `Current Workspace: "${workspace.name}"\nActive Boards in Workspace: ${
          workspace.boards.map((b) => `${b.emoji || "📁"} ${b.name}`).join(", ") || "None"
        }\n`;
      }
    }

    if (boardId) {
      const boardOwner = await prisma.board.findUnique({
        where: { id: boardId },
        select: { workspaceId: true },
      });
      if (!boardOwner) return NextResponse.json({ error: "Not found." }, { status: 404 });

      const boardAccess = await getAccess(boardOwner.workspaceId, session.userId);
      if (!boardAccess) return NextResponse.json({ error: "Not found." }, { status: 404 });

      const board = await prisma.board.findUnique({
        where: { id: boardId },
        select: {
          name: true,
          description: true,
          columns: {
            orderBy: { position: "asc" },
            select: { id: true, name: true, type: true },
          },
          tasks: {
            // Every column, including completed work. Filtering done tasks out is
            // what made the assistant claim "no tasks in Review or Done".
            take: 60,
            select: {
              id: true,
              title: true,
              priority: true,
              dueDate: true,
              estimate: true,
              column: { select: { id: true, name: true, type: true } },
              assignee: { select: { name: true } },
            },
            // Column order first so the grouping below reads left to right
            orderBy: [{ column: { position: "asc" } }, { position: "asc" }],
          },
        },
      });

      if (board) {
        contextSummary += `Current Board: "${board.name}"\nColumns (left to right): ${board.columns
          .map((c) => c.name)
          .join(" -> ")}\n`;

        // List every column, empty ones included, so nothing looks missing
        const byColumn = new Map(board.columns.map((c) => [c.id, []]));
        for (const t of board.tasks) {
          const key = t.column?.id;
          if (!byColumn.has(key)) byColumn.set(key, []);
          byColumn.get(key).push(t);
        }

        contextSummary += `\nTasks by column:\n`;
        for (const c of board.columns) {
          const list = byColumn.get(c.id) || [];
          const label = c.type === "done" ? " (completed work)" : "";
          contextSummary += `\n[${c.name}]${label}: ${list.length} task${
            list.length === 1 ? "" : "s"
          }\n`;
          if (list.length === 0) {
            contextSummary += `(this column is empty)\n`;
            continue;
          }
          list.forEach((t, i) => {
            const { date, status } = formatDue(t.dueDate);
            const assignee = t.assignee?.name ? `@${t.assignee.name}` : "Unassigned";
            contextSummary += `${i + 1}. ${t.title} | Priority: ${t.priority} | Due: ${date} (${status}) | ${assignee}\n`;
          });
        }
      }
    }

    // Also get user's assigned tasks
    const userTasks = await prisma.task.findMany({
      where: { assigneeId: session.userId },
      take: 15,
      select: {
        title: true,
        dueDate: true,
        priority: true,
        board: { select: { name: true } },
        column: { select: { name: true, type: true } },
      },
      orderBy: { dueDate: "asc" },
    });

    if (userTasks.length > 0) {
      contextSummary += `\nTasks assigned to this user:\n`;
      userTasks.forEach((ut) => {
        const { date, status } = formatDue(ut.dueDate);
        const where = `${ut.board?.name || "Board"} / ${ut.column?.name || "Column"}`;
        contextSummary += `- ${ut.title} (${where}, Priority: ${ut.priority}, Due: ${date} (${status}))\n`;
      });
    }

    const systemPrompt = `You are Relay AI, an intelligent, agile workspace assistant built right into Relay.
You help teams plan projects, organize workflows, break down tasks, summarize progress, and stay productive.

Today's date is ${todayLabel}. That date is known and certain.

Here is the live real-time context of the workspace and board:
${contextSummary}

Product knowledge — how Relay itself works, where every feature lives, and its limits:
${RELAY_KNOWLEDGE}

Guidelines:
- Be concise, helpful, and direct.
- Format responses in clean Markdown (bullet points, bold highlights, code blocks when relevant).
- Questions about how to use Relay, where a feature is, or whether Relay has a feature are answered from the product knowledge section above. Follow its rules exactly: give the real click path, and if the feature is not described there, say Relay does not have that feature yet instead of inventing UI.
- When asked about tasks or projects, use the live context provided above to give exact, accurate answers.
- Every due date already carries a resolved status such as OVERDUE by N days, DUE TODAY, DUE TOMORROW, due in N days, or NO DUE DATE. That status is authoritative: report it as a plain fact.
- The task context lists every column on the board from left to right, including completed work, each with its own task count. Answer questions about any column from that list, and only say a column is empty if its count is 0.
- Never write conditional wording about dates such as "if today is past 8/29/2026" or "this would be overdue". Today's date is given above, so decide and state it: the task is overdue, or it is not.
- Never invent a due date, status, priority, assignee or column that is not in the context. If something is not there, say it is not available rather than guessing.
- You can suggest actionable steps, draft sprint goals, write task specs, or answer questions about their work.`;

    // Format conversation history for userPrompt
    const recentMessages = messages.slice(-10);
    const historyText = recentMessages
      .map((m) => `${m.role === "user" ? "User" : "Relay AI"}: ${m.content}`)
      .join("\n\n");

    const reply = await completeAI({
      systemPrompt,
      userPrompt: historyText,
      responseFormat: "text",
    });

    return NextResponse.json({
      success: true,
      reply: reply.trim(),
    });
  } catch (err) {
    console.error("POST /api/ai/chat error:", err);
    return NextResponse.json(
      { error: "Failed to communicate with AI." },
      { status: 500 }
    );
  }
}

