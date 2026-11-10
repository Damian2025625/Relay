// Pure data — safe for both client and server components.
// Server helpers (seed/get) live in src/lib/labels.js.

export const DEFAULT_LABELS = [
  { name: "Design", color: "#2563EB" },        // blue
  { name: "Development", color: "#7C3AED" },   // violet
  { name: "Marketing", color: "#F97316" },     // orange
  { name: "High", color: "#EAB308" },          // yellow
  { name: "Feature", color: "#84CC16" },       // lime
  { name: "Research", color: "#059669" },      // emerald
  { name: "Documentation", color: "#0EA5E9" }, // sky
  { name: "QA", color: "#C026D3" },            // fuchsia
  { name: "Urgent", color: "#E7000B" },        // pure red
  { name: "Bug", color: "#9F1239" },           // dark crimson (much darker than Urgent)
  { name: "Low", color: "#64748B" },           // slate gray
  { name: "Blocked", color: "#111827" },       // near-black
];

export const LABEL_COLORS = [
  "#2563EB", "#7C3AED", "#C026D3", "#DB2777",
  "#E7000B", "#9F1239", "#F97316", "#EAB308",
  "#84CC16", "#16A34A", "#059669", "#0EA5E9",
  "#0891B2", "#64748B", "#111827", "#F472B6",
];
