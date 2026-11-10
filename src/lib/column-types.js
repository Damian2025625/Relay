const TODO_NAMES = ["to do", "todo", "backlog", "queue", "icebox"];
const IN_PROGRESS_NAMES = ["in progress", "doing", "in progress", "working", "active"];
const DONE_NAMES = ["done", "complete", "completed", "shipped", "closed", "finished"];

export function detectColumnType(name) {
  const n = (name || "").trim().toLowerCase();
  if (TODO_NAMES.includes(n)) return "todo";
  if (IN_PROGRESS_NAMES.includes(n)) return "in_progress";
  if (DONE_NAMES.includes(n)) return "done";
  return null;
}

export const COLUMN_TYPES = [
  { id: "todo", label: "To Do" },
  { id: "in_progress", label: "In Progress" },
  { id: "done", label: "Done" },
  { id: null, label: "None" },
];
