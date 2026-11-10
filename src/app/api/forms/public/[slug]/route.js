import { NextResponse } from "next/server";
import { writeFile, mkdir } from "fs/promises";
import path from "path";
import crypto from "crypto";
import prisma from "@/lib/prisma";
import { notifyBoard } from "@/lib/pusher";
import { notifyMany, NOTIFICATION_TYPES } from "@/lib/notify";

const PRIORITIES = new Set(["urgent", "high", "medium", "low", "none"]);
const MAX_FILE_SIZE = 10 * 1024 * 1024;
const MAX_FILES = 5;
const UPLOAD_DIR = path.join(process.cwd(), "uploads");

function parseOptions(raw) {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function GET(request, { params }) {
  const { slug } = await params;

  const form = await prisma.form.findUnique({
    where: { slug },
    select: {
      id: true,
      name: true,
      slug: true,
      description: true,
      active: true,
      boardId: true,
      questions: { orderBy: { order: "asc" } },
      board: { select: { name: true, emoji: true, workspaceId: true } },
    },
  });

  if (!form || !form.active) {
    return NextResponse.json(
      { error: "This form doesn't exist or is no longer accepting responses." },
      { status: 404 }
    );
  }

  const questions = form.questions.map((q) => ({
    id: q.id,
    kind: q.kind,
    label: q.label,
    type: q.type,
    required: q.required,
    options: parseOptions(q.options),
  }));

  const payload = {
    name: form.name,
    description: form.description,
    boardName: form.board.name,
    boardEmoji: form.board.emoji,
    questions,
  };

  const hasLabels = questions.some((q) => q.kind === "labels");
  const hasAssignee = questions.some((q) => q.kind === "assignee");

  if (hasLabels) {
    payload.labels = await prisma.label.findMany({
      where: { boardId: form.boardId },
      orderBy: { position: "asc" },
      select: { id: true, name: true, color: true },
    });
  }

  if (hasAssignee) {
    const owner = await prisma.workspace.findUnique({
      where: { id: form.board.workspaceId },
      select: { user: { select: { id: true, name: true, avatar: true } } },
    });
    const members = await prisma.member.findMany({
      where: { workspaceId: form.board.workspaceId, status: "active" },
      select: { user: { select: { id: true, name: true, avatar: true } } },
    });
    const users = [owner?.user, ...members.map((m) => m.user)].filter(Boolean);
    const seen = new Set();
    payload.members = users.filter((u) => {
      if (seen.has(u.id)) return false;
      seen.add(u.id);
      return true;
    });
  }

  return NextResponse.json(payload);
}

export async function POST(request, { params }) {
  const { slug } = await params;

  const form = await prisma.form.findUnique({
    where: { slug },
    select: {
      id: true,
      name: true,
      active: true,
      columnId: true,
      boardId: true,
      questions: { orderBy: { order: "asc" } },
      board: {
        select: {
          id: true,
          workspaceId: true,
          columns: { orderBy: { position: "asc" }, select: { id: true, position: true } },
        },
      },
    },
  });

  if (!form || !form.active) {
    return NextResponse.json(
      { error: "This form doesn't exist or is no longer accepting responses." },
      { status: 404 }
    );
  }

  let answers = {};
  let filesByQuestion = {};
  const contentType = request.headers.get("content-type") || "";
  if (contentType.includes("multipart/form-data")) {
    let formData;
    try {
      formData = await request.formData();
    } catch {
      return NextResponse.json({ error: "Invalid form data." }, { status: 400 });
    }
    try {
      const raw = formData.get("answers");
      const parsed = typeof raw === "string" ? JSON.parse(raw) : null;
      if (parsed && typeof parsed === "object") answers = parsed;
    } catch {
      return NextResponse.json({ error: "Invalid answers." }, { status: 400 });
    }
    for (const [key, value] of formData.entries()) {
      if (key === "answers" || typeof value === "string") continue;
      (filesByQuestion[key] ||= []).push(value);
    }
  } else {
    let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
    }
    if (body?.answers && typeof body.answers === "object") answers = body.answers;
  }

  const valueOf = (q) => {
    const v = answers[q.id];
    if (v === undefined || v === null) return "";
    if (Array.isArray(v)) return v.map((x) => String(x).slice(0, 120)).slice(0, 20);
    return String(v).slice(0, 5000);
  };

  const fileQ = form.questions.find((q) => q.kind === "attachments");
  const incomingFiles = fileQ ? filesByQuestion[fileQ.id] || [] : [];
  if (incomingFiles.length > MAX_FILES) {
    return NextResponse.json({ error: `You can upload at most ${MAX_FILES} files.` }, { status: 400 });
  }
  for (const f of incomingFiles) {
    if (f.size > MAX_FILE_SIZE) {
      return NextResponse.json({ error: `"${f.name || "File"}" is too large (max 10MB).` }, { status: 400 });
    }
  }

  // Required checks
  for (const q of form.questions) {
    if (!q.required) continue;
    if (q.kind === "attachments") {
      if (incomingFiles.length === 0) {
        return NextResponse.json({ error: `"${q.label}" is required.` }, { status: 400 });
      }
      continue;
    }
    const v = valueOf(q);
    const empty = Array.isArray(v) ? v.length === 0 : !String(v).trim();
    if (empty) {
      return NextResponse.json({ error: `"${q.label}" is required.` }, { status: 400 });
    }
  }

  const titleQ = form.questions.find((q) => q.kind === "title");
  const title = titleQ ? String(valueOf(titleQ)).trim() : "";
  if (!title) {
    return NextResponse.json({ error: "Title is required." }, { status: 400 });
  }

  const descQ = form.questions.find((q) => q.kind === "description");
  const prioQ = form.questions.find((q) => q.kind === "priority");
  const dateQ = form.questions.find((q) => q.kind === "dueDate");
  const labelsQ = form.questions.find((q) => q.kind === "labels");
  const assigneeQ = form.questions.find((q) => q.kind === "assignee");

  let priority = "none";
  if (prioQ) {
    const v = String(valueOf(prioQ)).trim().toLowerCase();
    if (v && PRIORITIES.has(v)) priority = v;
  }

  let dueDate = null;
  if (dateQ) {
    const v = String(valueOf(dateQ)).trim();
    if (v) {
      const m = v.match(/^(\d{4})-(\d{2})-(\d{2})$/);
      if (m) dueDate = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
      else return NextResponse.json({ error: "Due date must be a valid date." }, { status: 400 });
    }
  }

  let labelIds = [];
  if (labelsQ) {
    const asked = Array.isArray(valueOf(labelsQ)) ? valueOf(labelsQ) : [];
    const valid = await prisma.label.findMany({
      where: { boardId: form.boardId, id: { in: asked } },
      select: { id: true },
    });
    labelIds = valid.map((l) => l.id);
  }

  let assigneeId = null;
  if (assigneeQ) {
    const v = String(valueOf(assigneeQ)).trim();
    if (v) {
      const ws = await prisma.workspace.findUnique({
        where: { id: form.board.workspaceId },
        select: { userId: true },
      });
      const isMember =
        v === ws?.userId ||
        !!(await prisma.member.findFirst({
          where: { workspaceId: form.board.workspaceId, userId: v, status: "active" },
          select: { id: true },
        }));
      if (!isMember) {
        return NextResponse.json({ error: "Invalid assignee." }, { status: 400 });
      }
      assigneeId = v;
    }
  }

  // Custom answers → appended to the description
  const extraParts = [];
  if (descQ) {
    const v = String(valueOf(descQ)).trim();
    if (v) extraParts.push(v);
  }
  for (const q of form.questions) {
    if (q.kind !== "custom") continue;
    const v = valueOf(q);
    const empty = Array.isArray(v) ? v.length === 0 : !String(v).trim();
    if (empty) continue;
    const text = Array.isArray(v) ? v.join(", ") : String(v).trim();
    extraParts.push(`**${q.label}**\n${text}`);
  }
  const description = extraParts.length > 0 ? extraParts.join("\n\n") : null;

  const columnId = form.columnId || form.board.columns[0]?.id;
  if (!columnId) {
    return NextResponse.json({ error: "This board has no columns to place the task." }, { status: 400 });
  }

  const last = await prisma.task.findFirst({
    where: { columnId },
    orderBy: { position: "desc" },
    select: { position: true },
  });

  const task = await prisma.task.create({
    data: {
      title: title.slice(0, 300),
      description,
      priority,
      dueDate,
      position: (last?.position ?? -1) + 1,
      boardId: form.boardId,
      columnId,
      assigneeId,
      ...(labelIds.length > 0
        ? { labels: { create: labelIds.map((id) => ({ labelId: id })) } }
        : {}),
    },
    select: { id: true, title: true },
  });

  await prisma.formSubmission.create({
    data: {
      formId: form.id,
      taskId: task.id,
      data: JSON.stringify(answers),
    },
  });

  // Save uploaded files as task attachments (anonymous public upload)
  if (incomingFiles.length > 0) {
    try {
      await mkdir(UPLOAD_DIR, { recursive: true });
      for (const file of incomingFiles) {
        try {
          const safeName = (file.name || "file").replace(/[^\w.\- ()\[\]]+/g, "_").slice(0, 120);
          const ext = path.extname(safeName).toLowerCase();
          const storedName = `${crypto.randomBytes(16).toString("hex")}${ext}`;
          const buffer = Buffer.from(await file.arrayBuffer());
          await writeFile(path.join(UPLOAD_DIR, storedName), buffer);
          const attachment = await prisma.attachment.create({
            data: {
              name: safeName,
              size: file.size,
              mimeType: file.type || "application/octet-stream",
              taskId: task.id,
              uploaderId: null,
            },
          });
          await writeFile(path.join(UPLOAD_DIR, `${attachment.id}.path`), storedName, "utf8");
        } catch {}
      }
    } catch {}
  }

  // Live board update + team notifications (no actor — public submitter)
  notifyBoard(form.boardId, null, { taskId: task.id, formSlug: slug });

  try {
    const owner = await prisma.workspace.findUnique({
      where: { id: form.board.workspaceId },
      select: { userId: true },
    });
    const members = await prisma.member.findMany({
      where: { workspaceId: form.board.workspaceId, status: "active" },
      select: { userId: true },
    });
    const ids = [owner?.userId, ...members.map((m) => m.userId)].filter(Boolean);
    await notifyMany(ids, {
      type: NOTIFICATION_TYPES.FORM_SUBMISSION,
      taskId: task.id,
      actorId: null,
      data: { formName: form.name, formSlug: slug },
    });
  } catch {}

  return NextResponse.json({ success: true, taskTitle: task.title });
}
