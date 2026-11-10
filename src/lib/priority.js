export const PRIORITIES = [
  { id: "urgent", label: "Urgent", color: "#DC2626" },
  { id: "high", label: "High", color: "#EA580C" },
  { id: "medium", label: "Medium", color: "#2563EB" },
  { id: "low", label: "Low", color: "#6B6B6B" },
  { id: "none", label: "None", color: null },
];

export const PRIORITY_IDS = ["urgent", "high", "medium", "low", "none"];

export function normalizePriority(value) {
  return PRIORITY_IDS.includes(value) ? value : "none";
}

export function getPriority(id) {
  return PRIORITIES.find((p) => p.id === id) || PRIORITIES[PRIORITIES.length - 1];
}
