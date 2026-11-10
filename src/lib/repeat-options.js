export const REPEAT_OPTIONS = [
  { id: "none", name: "Does not repeat" },
  { id: "daily", name: "Daily" },
  { id: "weekdays", name: "Weekdays" },
  { id: "weekly", name: "Weekly" },
  { id: "monthly", name: "Monthly" },
];

const VALID = new Set(["daily", "weekdays", "weekly", "monthly"]);

export function isValidRepeat(value) {
  return value === null || value === undefined || value === "" || VALID.has(value);
}

export function normalizeRepeat(value) {
  return VALID.has(value) ? value : null;
}

export function repeatLabel(value) {
  return REPEAT_OPTIONS.find((o) => o.id === value)?.name || null;
}

export const REPEAT_LABELS = {
  daily: "daily",
  weekdays: "on weekdays",
  weekly: "weekly",
  monthly: "monthly",
};
