import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { verifyCron } from "@/lib/cron-auth";
import { sendEmail } from "@/lib/mail";
import { escapeHtml } from "@/lib/mail/escape";
import { emailShell, greeting, paragraph, taskCard, signoff } from "@/lib/mail/layout";
import { getPreference } from "@/lib/notification-prefs";

const DAY_MS = 24 * 60 * 60 * 1000;

function startOfDay(d) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

/* Collect the tasks that should appear in a user's digest. */
async function collectTasks(userId, today) {
  const tomorrow = new Date(today.getTime() + DAY_MS);

  const userWorkspaces = await prisma.workspace.findMany({
    where: { userId },
    select: { id: true },
  });
  const userMembers = await prisma.member.findMany({
    where: { userId },
    select: { workspaceId: true },
  });
  const workspaceIds = [
    ...new Set([...userWorkspaces.map((w) => w.id), ...userMembers.map((m) => m.workspaceId)]),
  ];

  if (workspaceIds.length === 0) return [];

  return prisma.task.findMany({
    where: {
      OR: [
        { dueDate: { gte: today, lt: tomorrow } },
        { assigneeId: userId, dueDate: null },
      ],
      board: { workspaceId: { in: workspaceIds } },
    },
    include: {
      board: { select: { id: true, name: true, emoji: true } },
      assignee: { select: { id: true, name: true, email: true } },
    },
    orderBy: { dueDate: "asc" },
  });
}

function buildEmail(tasks, today, recipientName) {
  const cards = tasks
    .map((t) => {
      const due = t.dueDate
        ? new Date(t.dueDate).toLocaleDateString(undefined, { month: "short", day: "numeric" })
        : "No due date";
      const board = t.board ? `${t.board.emoji ? `${t.board.emoji} ` : ""}${t.board.name}` : "";
      const assignee = t.assignee?.name ? ` @${t.assignee.name}` : "";

      const rows = [];
      if (assignee) rows.push(escapeHtml(assignee.trim()));
      if (board) rows.push(escapeHtml(board));
      rows.push(`<strong style="color:#0A0A0A;">Due:</strong> ${escapeHtml(due)}`);

      return taskCard({ title: t.title, rows });
    })
    .join("");

  const inner = `
    ${greeting(`Hi ${recipientName || "there"},`)}

    ${paragraph(
      `Here is everything on your plate for <strong>${escapeHtml(
        today.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })
      )}</strong>.`
    )}

    <div style="margin-top:32px;">${cards}</div>

    <p style="margin:8px 0 0; font-size:13px; color:#6B6B6B; line-height:1.6;">
      <strong style="color:#0A0A0A;">No due date?</strong> Open a task and set one so it shows up here tomorrow.
    </p>

    <p style="margin:6px 0 0; font-size:13px; color:#6B6B6B; line-height:1.6;">
      <strong style="color:#0A0A0A;">Done already?</strong> Mark it complete and it drops out of tomorrow&apos;s digest.
    </p>

    <p style="margin:24px 0 0; font-size:13px; color:#9CA3AF; line-height:1.5;">
      Turn this off in Settings &rarr; Notifications &rarr; Daily email digest.
    </p>

    ${signoff()}
  `;

  return emailShell({ title: "Tasks Due Today", inner });
}

export async function GET(request) {
  try {
    const session = await getSession(request);
    const today = startOfDay(new Date());

    /* Manual mode: send only to the signed-in user. */
    if (session?.userId) {
      const pref = await getPreference(session.userId, "digest");
      if (!pref?.email) {
        return NextResponse.json({ sent: false, count: 0, reason: "digest_disabled" });
      }

      const user = await prisma.user.findUnique({
        where: { id: session.userId },
        select: { name: true, email: true },
      });
      const tasks = await collectTasks(session.userId, today);
      if (tasks.length === 0 || !user?.email) {
        return NextResponse.json({ sent: false, count: tasks.length });
      }

      await sendEmail({
        to: user.email,
        subject: `Tasks Due Today | ${today.toLocaleDateString()}`,
        html: buildEmail(tasks, today, user.name),
      });
      return NextResponse.json({ sent: true, count: tasks.length });
    }

    /* Cron mode: send a digest to every user who has it enabled.
       This path mails the whole user base, so it requires the scheduler
       secret. Without it, any anonymous request could trigger a blast. */
    const auth = await verifyCron(request);
    if (auth.unconfigured) {
      return NextResponse.json({ error: "CRON_SECRET is not configured." }, { status: 503 });
    }
    if (!auth.ok) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });

    const recipients = await prisma.user.findMany({
      select: { id: true, name: true, email: true },
    });

    let sent = 0;
    let totalTasks = 0;
    const errors = [];

    for (const user of recipients) {
      try {
        const pref = await getPreference(user.id, "digest");
        if (!pref?.email || !user.email) continue;

        const tasks = await collectTasks(user.id, today);
        if (tasks.length === 0) continue;

        await sendEmail({
          to: user.email,
          subject: `Tasks Due Today | ${today.toLocaleDateString()}`,
          html: buildEmail(tasks, today, user.name),
        });
        sent += 1;
        totalTasks += tasks.length;
      } catch (e) {
        errors.push({ userId: user.id, error: e?.message || "failed" });
      }
    }

    return NextResponse.json({ sent: sent > 0, recipients: sent, totalTasks, errors });
  } catch (error) {
    console.error("Digest error:", error);
    return NextResponse.json({ error: "Failed to send digest." }, { status: 500 });
  }
}
