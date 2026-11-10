/* Relay Board Export Engine
   Exports to:
   1. Universal CSV (compatible with Jira, Asana, Monday, ClickUp, Linear, Excel)
   2. Trello / Relay Compatible JSON (compatible with Trello import & Relay importer)
*/

function escapeCSV(val) {
  if (val === null || val === undefined) return "";
  const str = String(val);
  if (str.includes('"') || str.includes(",") || str.includes("\n") || str.includes("\r")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportBoardToCSV(board) {
  if (!board) throw new Error("No board data provided for export.");

  // Flatten all tasks from columns or board.tasks
  const columns = board.columns || [];
  const colMap = new Map();
  columns.forEach((c) => colMap.set(c.id, c.name));

  let tasks = [];
  if (columns.some((c) => Array.isArray(c.tasks) && c.tasks.length > 0)) {
    columns.forEach((c) => {
      (c.tasks || []).forEach((t) => {
        tasks.push({ ...t, columnName: c.name });
      });
    });
  } else if (Array.isArray(board.tasks)) {
    tasks = board.tasks.map((t) => ({
      ...t,
      columnName: t.columnName || colMap.get(t.columnId) || "To Do",
    }));
  }

  // Headers formatted for Jira, Asana, Linear, and universal PM tools
  const headers = [
    "Issue Id",
    "Parent Id",
    "Issue Type",
    "Summary",
    "Description",
    "Status",
    "Priority",
    "Due Date",
    "Start Date",
    "Story Points",
    "Assignee",
    "Labels",
    "Created Date",
  ];

  const rows = [headers.map(escapeCSV).join(",")];

  tasks.forEach((t) => {
    const labelsStr = (t.labels || [])
      .map((l) => (typeof l === "string" ? l : l.name))
      .filter(Boolean)
      .join(", ");

    const assigneeStr = t.assignee
      ? t.assignee.name || t.assignee.email || ""
      : "";

    // Build description: append subtask checklist so Jira/Asana show it right inside the ticket
    let fullDescription = t.description || "";
    if (Array.isArray(t.subtasks) && t.subtasks.length > 0) {
      const checklistText = t.subtasks
        .map((st) => `- [${st.done ? "x" : " "}] ${st.title}`)
        .join("\n");
      fullDescription = fullDescription
        ? `${fullDescription}\n\nSubtasks / Checklist:\n${checklistText}`
        : `Subtasks / Checklist:\n${checklistText}`;
    }

    // 1. Parent Task Row
    const parentRow = [
      escapeCSV(t.id),
      "", // No Parent Id for top-level tasks
      "Task", // Issue Type
      escapeCSV(t.title || "Untitled Task"),
      escapeCSV(fullDescription),
      escapeCSV(t.columnName || "To Do"),
      escapeCSV(t.priority || "none"),
      escapeCSV(t.dueDate ? new Date(t.dueDate).toISOString() : ""),
      escapeCSV(t.startDate ? new Date(t.startDate).toISOString() : ""),
      escapeCSV(t.estimate != null ? t.estimate : ""),
      escapeCSV(assigneeStr),
      escapeCSV(labelsStr),
      escapeCSV(t.createdAt ? new Date(t.createdAt).toISOString() : ""),
    ];

    rows.push(parentRow.join(","));

    // 2. Child Sub-task Rows (Official Jira Sub-task format)
    if (Array.isArray(t.subtasks) && t.subtasks.length > 0) {
      t.subtasks.forEach((st, sIdx) => {
        const subtaskRow = [
          escapeCSV(`${t.id}-sub-${sIdx + 1}`), // Subtask Issue Id
          escapeCSV(t.id), // Parent Id pointing to parent task
          "Sub-task", // Issue Type recognized by Jira
          escapeCSV(st.title || "Checklist item"),
          "", // Subtask description
          st.done ? "Done" : "To Do", // Status
          escapeCSV(t.priority || "none"),
          "", // Due Date
          "", // Start Date
          "", // Story Points
          escapeCSV(assigneeStr),
          escapeCSV(labelsStr),
          escapeCSV(t.createdAt ? new Date(t.createdAt).toISOString() : ""),
        ];
        rows.push(subtaskRow.join(","));
      });
    }
  });

  // Prepend UTF-8 BOM so Excel opens with proper character encoding
  return "\uFEFF" + rows.join("\r\n");
}

export function exportBoardToJSON(board) {
  if (!board) throw new Error("No board data provided for export.");

  const columns = board.columns || [];
  const colMap = new Map();
  columns.forEach((c) => colMap.set(c.id, c.name));

  let tasks = [];
  if (columns.some((c) => Array.isArray(c.tasks) && c.tasks.length > 0)) {
    columns.forEach((c) => {
      (c.tasks || []).forEach((t) => {
        tasks.push({ ...t, columnId: c.id, columnName: c.name });
      });
    });
  } else if (Array.isArray(board.tasks)) {
    tasks = board.tasks.map((t) => ({
      ...t,
      columnName: t.columnName || colMap.get(t.columnId) || "To Do",
    }));
  }

  // Collect unique labels
  const labelMap = new Map();
  tasks.forEach((t) => {
    (t.labels || []).forEach((l) => {
      const name = typeof l === "string" ? l : l.name;
      const color = typeof l === "string" ? "#2563EB" : l.color || "#2563EB";
      if (name && !labelMap.has(name.toLowerCase())) {
        labelMap.set(name.toLowerCase(), { name, color });
      }
    });
  });

  // Structure 100% compatible with Trello JSON and Relay Universal Importer
  const trelloCompatible = {
    id: board.id,
    name: board.name || "Relay Board Export",
    desc: board.description || "",
    exportedAt: new Date().toISOString(),
    generator: "Relay (https://relay.app)",
    lists: columns.map((col, idx) => ({
      id: col.id,
      name: col.name,
      pos: col.position ?? idx,
      closed: false,
    })),
    labels: Array.from(labelMap.values()),
    cards: tasks.map((t, idx) => {
      const isDone = (t.columnName || "").toLowerCase().includes("done") ||
        (t.columnName || "").toLowerCase().includes("complete");

      const cardLabels = (t.labels || []).map((l) => ({
        name: typeof l === "string" ? l : l.name,
        color: typeof l === "string" ? "blue" : l.color || "blue",
      }));

      const checklists = [];
      if (Array.isArray(t.subtasks) && t.subtasks.length > 0) {
        checklists.push({
          id: `checklist_${t.id}`,
          name: "Checklist",
          checkItems: t.subtasks.map((st, sIdx) => ({
            id: st.id || `item_${sIdx}`,
            name: st.title || "Checklist item",
            state: st.done ? "complete" : "incomplete",
            pos: st.position ?? sIdx,
          })),
        });
      }

      return {
        id: t.id,
        name: t.title || "Untitled Task",
        desc: t.description || "",
        idList: t.columnId || (columns[0]?.id || "col_todo"),
        listName: t.columnName || "To Do",
        pos: t.position ?? idx,
        due: t.dueDate ? new Date(t.dueDate).toISOString() : null,
        start: t.startDate ? new Date(t.startDate).toISOString() : null,
        dueComplete: isDone,
        closed: false,
        priority: t.priority || "none",
        estimate: t.estimate ?? null,
        labels: cardLabels,
        checklists,
        members: t.assignee
          ? [
              {
                id: t.assignee.id || "member_1",
                fullName: t.assignee.name || t.assignee.email || "Member",
                username: t.assignee.email ? t.assignee.email.split("@")[0] : "member",
              },
            ]
          : [],
      };
    }),
  };

  return JSON.stringify(trelloCompatible, null, 2);
}

export function downloadBlob(content, filename, contentType) {
  const blob = new Blob([content], { type: contentType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

