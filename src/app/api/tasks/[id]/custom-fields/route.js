import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { authorizeTask } from "@/lib/task-auth";

/* Get and set custom field values on a task.
   GET -> [{ field, value }]
   PUT -> { values: { [fieldId]: "value" } } */

export async function GET(request, { params }) {
  const session = await getSession(request);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id: taskId } = await params;
  const auth = await authorizeTask(session, taskId, "view");
  if (auth.error) {
    return NextResponse.json({ error: auth.error.message }, { status: auth.error.status });
  }

  const [fields, values] = await Promise.all([
    prisma.customField.findMany({
      where: { boardId: auth.task.boardId },
      orderBy: { position: "asc" },
    }),
    prisma.taskCustomValue.findMany({ where: { taskId } }),
  ]);

  const valueMap = new Map(values.map((v) => [v.fieldId, v.value]));
  return NextResponse.json({
    fields: fields.map((f) => ({ ...f, value: valueMap.get(f.id) ?? "" })),
  });
}

export async function PUT(request, { params }) {
  const session = await getSession(request);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id: taskId } = await params;
  const auth = await authorizeTask(session, taskId, "edit");
  if (auth.error) {
    return NextResponse.json({ error: auth.error.message }, { status: auth.error.status });
  }

  const body = await request.json().catch(() => ({}));
  const values = body.values && typeof body.values === "object" ? body.values : {};
  const entries = Object.entries(values);
  if (entries.length === 0) {
    return NextResponse.json({ error: "No values provided" }, { status: 400 });
  }

  const boardFields = await prisma.customField.findMany({
    where: { boardId: auth.task.boardId },
    select: { id: true, type: true, options: true },
  });
  const fieldMap = new Map(boardFields.map((f) => [f.id, f]));

  const ops = [];
  for (const [fieldId, raw] of entries) {
    const field = fieldMap.get(fieldId);
    if (!field) continue; // field belongs to another board, ignore

    let value = raw == null ? "" : String(raw).trim();

    if (field.type === "number") {
      value = value === "" ? "" : String(Number(value));
      if (value !== "" && Number.isNaN(Number(value))) continue;
    }
    if (field.type === "select" && value !== "") {
      const options = Array.isArray(field.options) ? field.options : [];
      if (!options.includes(value)) continue;
    }

    ops.push(
      prisma.taskCustomValue.upsert({
        where: { taskId_fieldId: { taskId, fieldId } },
        create: { taskId, fieldId, value },
        update: { value },
      })
    );
  }

  if (ops.length > 0) await prisma.$transaction(ops);

  const saved = await prisma.taskCustomValue.findMany({ where: { taskId } });
  return NextResponse.json({ values: saved });
}
