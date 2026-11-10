import prisma from "@/lib/prisma";

export function slugify(name) {
  return (
    String(name || "")
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "form"
  );
}

export async function uniqueSlug(base, excludeId = null) {
  let slug = base;
  for (let i = 2; i < 50; i++) {
    const existing = await prisma.form.findUnique({ where: { slug }, select: { id: true } });
    if (!existing || existing.id === excludeId) return slug;
    slug = `${base}-${i}`;
  }
  return `${base}-${Date.now()}`;
}

const ALLOWED_KINDS = new Set(["title", "description", "priority", "dueDate", "labels", "assignee", "attachments", "custom"]);
const ALLOWED_TYPES = new Set(["text", "textarea", "select"]);

export function normalizeQuestions(questions) {
  if (!Array.isArray(questions)) return [];
  return questions
    .map((q, i) => {
      const kind = ALLOWED_KINDS.has(q?.kind) ? q.kind : "custom";
      let type = "text";
      if (kind === "title" || kind === "description") type = "textarea";
      else if (kind === "custom" && ALLOWED_TYPES.has(q?.type)) type = q.type;
      const options =
        kind === "custom" && type === "select" && Array.isArray(q?.options)
          ? JSON.stringify(q.options.map((o) => String(o).trim().slice(0, 80)).filter(Boolean).slice(0, 20))
          : null;
      return {
        kind,
        label: String(q?.label || "").trim().slice(0, 120) || (kind === "title" ? "Title" : "Question"),
        type,
        options,
        required: !!q?.required,
        order: i,
      };
    });
}
