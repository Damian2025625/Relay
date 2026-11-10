/* Relay Keyboard Shortcuts Registry & Utilities */

export function isEditableTarget(e) {
  const target = e.target;
  if (!target) return false;
  const tag = target.tagName?.toLowerCase();
  if (tag === "input" || tag === "textarea" || tag === "select") return true;
  if (target.isContentEditable) return true;
  if (target.closest?.("[contenteditable='true']")) return true;
  return false;
}

export function showShortcutToast(message, type = "info") {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent("relay:toast", {
      detail: { message, type },
    })
  );
}

export const SHORTCUT_CATEGORIES = [
  {
    id: "global",
    name: "Global Shortcuts",
    icon: "Globe",
    shortcuts: [
      { keys: ["Ctrl", "K"], macKeys: ["⌘", "K"], label: "Open Command Palette / Search", context: "Anywhere" },
      { keys: ["?"], macKeys: ["?"], label: "Show Keyboard Shortcuts Cheat Sheet", context: "Anywhere" },
      { keys: ["Ctrl", "\\"], macKeys: ["⌘", "\\"], label: "Toggle Sidebar Collapse (or [ or Ctrl+B)", context: "Anywhere" },
      { keys: ["Ctrl", "Shift", "L"], macKeys: ["⌘", "Shift", "L"], label: "Toggle Dark / Light Theme", context: "Anywhere" },
      { keys: ["C"], macKeys: ["C"], label: "Create New Task (or N)", context: "Anywhere" },
    ],
  },
  {
    id: "navigation",
    name: "Quick Navigation (Press G, then key)",
    icon: "Compass",
    shortcuts: [
      { keys: ["G", "B"], macKeys: ["G", "B"], label: "Go to Active Board / Dashboard", context: "Anywhere" },
      { keys: ["G", "P"], macKeys: ["G", "P"], label: "Go to Projects", context: "Anywhere" },
      { keys: ["G", "T"], macKeys: ["G", "T"], label: "Go to My Tasks", context: "Anywhere" },
      { keys: ["G", "I"], macKeys: ["G", "I"], label: "Go to Inbox / Notifications", context: "Anywhere" },
      { keys: ["G", "N"], macKeys: ["G", "N"], label: "Go to Notes & Docs", context: "Anywhere" },
      { keys: ["G", "S"], macKeys: ["G", "S"], label: "Go to Settings", context: "Anywhere" },
    ],
  },
  {
    id: "board",
    name: "Project Board & Views",
    icon: "LayoutGrid",
    shortcuts: [
      { keys: ["1"], macKeys: ["1"], label: "Switch to Kanban Board View", context: "Project Board" },
      { keys: ["2"], macKeys: ["2"], label: "Switch to List / Table View", context: "Project Board" },
      { keys: ["3"], macKeys: ["3"], label: "Switch to Calendar View", context: "Project Board" },
      { keys: ["4"], macKeys: ["4"], label: "Switch to Timeline / Gantt View", context: "Project Board" },
      { keys: ["F"], macKeys: ["F"], label: "Focus Search & Filter bar (or /)", context: "Project Board" },
      { keys: ["Alt", "I"], macKeys: ["⌥", "I"], label: "Import Board (Trello / Jira / CSV)", context: "Anywhere" },
      { keys: ["Alt", "P"], macKeys: ["⌥", "P"], label: "Create New Project", context: "Anywhere" },
      { keys: ["Z"], macKeys: ["Z"], label: "Toggle Focus / Zen Mode", context: "Project Board" },
      { keys: ["R"], macKeys: ["R"], label: "Refresh Board Data", context: "Project Board" },
    ],
  },
  {
    id: "task_modal",
    name: "Inside Task Detail Modal",
    icon: "FileText",
    shortcuts: [
      { keys: ["E"], macKeys: ["E"], label: "Edit Task Title", context: "Task Modal" },
      { keys: ["D"], macKeys: ["D"], label: "Edit Task Description", context: "Task Modal" },
      { keys: ["A"], macKeys: ["A"], label: "Assign Team Member", context: "Task Modal" },
      { keys: ["T"], macKeys: ["T"], label: "Set Due Date & Time", context: "Task Modal" },
      { keys: ["P"], macKeys: ["P"], label: "Set Priority (Urgent/High/Med/Low)", context: "Task Modal" },
      { keys: ["L"], macKeys: ["L"], label: "Manage Labels & Tags", context: "Task Modal" },
      { keys: ["S"], macKeys: ["S"], label: "Add Subtask / Checklist Item", context: "Task Modal" },
      { keys: ["Ctrl", "Enter"], macKeys: ["⌘", "Enter"], label: "Save Changes / Submit Comment", context: "Task Modal" },
      { keys: ["Esc"], macKeys: ["Esc"], label: "Close Modal", context: "Task Modal" },
    ],
  },
  {
    id: "notes",
    name: "Notes & Docs",
    icon: "StickyNote",
    shortcuts: [
      { keys: ["Alt", "N"], macKeys: ["⌥", "N"], label: "Create New Note", context: "Notes Page" },
      { keys: ["Alt", "P"], macKeys: ["⌥", "P"], label: "Pin / Unpin Note", context: "Inside Note" },
      { keys: ["Alt", "A"], macKeys: ["⌥", "A"], label: "Archive Note", context: "Inside Note" },
    ],
  },
];

