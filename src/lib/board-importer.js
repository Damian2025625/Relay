/* Board Import Engine for Relay
   Supports:
   - Trello (JSON export)
   - Jira (CSV export)
   - Asana (CSV export)
   - Monday.com (CSV export)
   - ClickUp (CSV export)
   - Notion (CSV export)
   - Linear (CSV export)
   - Generic CSV (spreadsheets / Excel)
*/

const FALLBACK_COLUMN_COLORS = [
  "#6B7280", // Gray (To Do)
  "#2563EB", // Blue (In Progress)
  "#7C3AED", // Purple (Review / QA)
  "#16A34A", // Green (Done)
  "#D97706", // Amber
  "#DC2626", // Red
  "#0891B2", // Cyan
  "#DB2777", // Pink
];

const LABEL_COLORS = [
  "#2563EB", "#16A34A", "#D97706", "#DC2626", "#7C3AED", "#0891B2", "#DB2777", "#65A30D"
];

/* Robust CSV parser that handles quotes, escaped quotes, and multiline values */
export function parseCSVToRows(text) {
  const rows = [];
  let currentRow = [];
  let currentField = "";
  let insideQuotes = false;
  let i = 0;

  // Remove BOM if present
  if (text.charCodeAt(0) === 0xFEFF) {
    text = text.slice(1);
  }

  while (i < text.length) {
    const char = text[i];
    const nextChar = text[i + 1];

    if (char === '"') {
      if (insideQuotes && nextChar === '"') {
        currentField += '"';
        i += 2;
        continue;
      }
      insideQuotes = !insideQuotes;
      i++;
      continue;
    }

    if (char === "," && !insideQuotes) {
      currentRow.push(currentField.trim());
      currentField = "";
      i++;
      continue;
    }

    if ((char === "\r" || char === "\n") && !insideQuotes) {
      if (char === "\r" && nextChar === "\n") i++;
      currentRow.push(currentField.trim());
      if (currentRow.some((c) => c !== "")) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentField = "";
      i++;
      continue;
    }

    currentField += char;
    i++;
  }

  if (currentField || currentRow.length > 0) {
    currentRow.push(currentField.trim());
    if (currentRow.some((c) => c !== "")) {
      rows.push(currentRow);
    }
  }

  return rows;
}

function normalizePriority(val) {
  if (!val) return "none";
  const s = String(val).toLowerCase().trim();
  if (s.includes("urgent") || s.includes("critical") || s.includes("highest") || s.includes("blocker") || s === "p1") return "urgent";
  if (s.includes("high") || s === "p2" || s.includes("major")) return "high";
  if (s.includes("medium") || s.includes("normal") || s.includes("moderate") || s === "p3") return "medium";
  if (s.includes("low") || s.includes("minor") || s.includes("trivial") || s === "p4" || s === "p5") return "low";
  return "none";
}

function parseDate(val) {
  if (!val) return null;
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function parseEstimate(val) {
  if (val === null || val === undefined || val === "") return null;
  const n = parseFloat(String(val).replace(/[^0-9.]/g, ""));
  return Number.isFinite(n) && n >= 0 ? n : null;
}

/* 1. Parse Trello JSON Export */
export function parseTrelloJSON(json, defaultBoardName = "Trello Import") {
  if (!json || typeof json !== "object") {
    throw new Error("Invalid Trello JSON file.");
  }

  const boardName = json.name || defaultBoardName;

  // Active lists -> Columns
  const rawLists = (json.lists || []).filter((l) => !l.closed);
  const listMap = new Map();
  const columns = [];

  rawLists.sort((a, b) => (a.pos ?? 0) - (b.pos ?? 0)).forEach((l, idx) => {
    const colName = l.name.trim();
    const color = FALLBACK_COLUMN_COLORS[idx % FALLBACK_COLUMN_COLORS.length];
    listMap.set(l.id, colName);
    columns.push({
      name: colName,
      color,
      type: colName.toLowerCase().includes("done") || colName.toLowerCase().includes("complete") ? "done" : "todo",
    });
  });

  // Checklists map (checklistId -> items)
  const checklistMap = new Map();
  (json.checklists || []).forEach((cl) => {
    const items = (cl.checkItems || []).map((ci) => ({
      title: ci.name.trim(),
      done: ci.state === "complete",
    }));
    checklistMap.set(cl.id, items);
  });

  // Also handle inline checklists embedded directly on each card
  const rawCards = (json.cards || []).filter((c) => !c.closed);

  // If no top-level lists exist, derive columns from card listName / list fields
  if (columns.length === 0) {
    const discoveredCols = new Set();
    rawCards.forEach((c) => {
      const colName = (c.listName || c.list || "").trim();
      if (colName) discoveredCols.add(colName);
    });
    if (discoveredCols.size > 0) {
      Array.from(discoveredCols).forEach((name, idx) => {
        const lower = name.toLowerCase();
        const type = lower.includes("done") || lower.includes("complete")
          ? "done"
          : lower.includes("progress") || lower.includes("doing") || lower.includes("review")
            ? "in_progress"
            : "todo";
        columns.push({
          name,
          color: FALLBACK_COLUMN_COLORS[idx % FALLBACK_COLUMN_COLORS.length],
          type,
        });
      });
    }
  }

  // Final fallback: default 3 columns if still empty
  if (columns.length === 0) {
    columns.push(
      { name: "To Do", color: "#6B7280", type: "todo" },
      { name: "In Progress", color: "#2563EB", type: "in_progress" },
      { name: "Done", color: "#16A34A", type: "done" }
    );
  }

  // Unique labels collector
  const labelsMap = new Map();

  // Active cards -> Tasks
  rawCards.sort((a, b) => (a.pos ?? 0) - (b.pos ?? 0));

  const tasks = rawCards.map((c) => {
    // Resolve column: idList map first, then listName/list field, then fallback
    const targetCol = listMap.get(c.idList)
      || (c.listName || c.list || "").trim()
      || columns[0]?.name
      || "To Do";

    // Extract subtasks from checklists (top-level refs)
    const subtasks = [];
    if (Array.isArray(c.idChecklists)) {
      c.idChecklists.forEach((clId) => {
        const items = checklistMap.get(clId);
        if (items) subtasks.push(...items);
      });
    }
    // Also handle inline checklists array on card itself
    if (Array.isArray(c.checklists)) {
      c.checklists.forEach((cl) => {
        (cl.checkItems || []).forEach((ci) => {
          subtasks.push({
            title: (ci.name || ci.title || "").trim() || "Checklist item",
            done: ci.state === "complete" || ci.done === true,
          });
        });
      });
    }

    // Extract labels
    const taskLabels = [];
    (c.labels || []).forEach((lbl) => {
      const name = lbl.name?.trim() || lbl.color;
      if (name) {
        if (!labelsMap.has(name.toLowerCase())) {
          const color = lbl.color && lbl.color !== "null"
            ? (lbl.color.startsWith("#") ? lbl.color : LABEL_COLORS[labelsMap.size % LABEL_COLORS.length])
            : LABEL_COLORS[labelsMap.size % LABEL_COLORS.length];
          labelsMap.set(name.toLowerCase(), { name, color });
        }
        taskLabels.push(name);
      }
    });

    return {
      title: c.name?.trim() || "Untitled Task",
      description: c.desc?.trim() || null,
      columnName: targetCol,
      dueDate: parseDate(c.due),
      startDate: parseDate(c.start),
      priority: "none",
      estimate: null,
      subtasks,
      labels: taskLabels,
    };
  });

  return {
    platform: "trello",
    boardName,
    boardDescription: (json.desc || json.description || "").trim() || null,
    columns,
    tasks,
    labels: Array.from(labelsMap.values()),
  };
}

/* 2. Parse Universal CSV (Jira, Asana, Monday, ClickUp, Notion, Linear, Generic) */
export function parseBoardCSV(csvText, fileName = "") {
  const rows = parseCSVToRows(csvText);
  if (rows.length < 2) {
    throw new Error("The CSV file is empty or missing data rows.");
  }

  const rawHeaders = rows[0];
  const headers = rawHeaders.map((h) => h.toLowerCase().trim());

  // Helper to find header column index
  function findColIndex(...candidates) {
    for (const c of candidates) {
      const idx = headers.findIndex((h) => h === c || h.includes(c));
      if (idx !== -1) return idx;
    }
    return -1;
  }

  // Detect platform flavor
  let platform = "csv";
  if (headers.some((h) => h.includes("issue key") || h.includes("issue id") || h.includes("summary"))) {
    platform = "jira";
  } else if (headers.some((h) => h.includes("section/column") || h.includes("task id"))) {
    platform = "asana";
  } else if (headers.some((h) => h.includes("group") && headers.some((h) => h.includes("item")))) {
    platform = "monday";
  } else if (headers.some((h) => h.includes("linear id") || h.includes("cycle"))) {
    platform = "linear";
  } else if (headers.some((h) => h.includes("clickup") || h.includes("list name"))) {
    platform = "clickup";
  }

  // Find column indices
  const titleIdx = findColIndex("summary", "title", "task name", "name", "issue summary", "item name", "item", "subject");
  const descIdx = findColIndex("description", "details", "notes", "body", "task description");
  const statusIdx = findColIndex("status", "column", "list", "stage", "state", "section/column", "group", "phase");
  const prioIdx = findColIndex("priority", "urgency", "severity");
  const dueIdx = findColIndex("due date", "due", "deadline", "target date", "end date", "completion date");
  const startIdx = findColIndex("start date", "start", "begin date");
  const estimateIdx = findColIndex("story points", "points", "estimate", "pts", "effort", "original estimate");
  const labelIdx = findColIndex("labels", "tags", "categories", "components");

  if (titleIdx === -1) {
    throw new Error("Could not find a task title column. The CSV must have a 'Title', 'Summary', or 'Name' column.");
  }

  const boardName = fileName
    ? fileName.replace(/\.[^/.]+$/, "").replace(/[-_]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
    : "Imported Board";

  // Collect unique statuses -> columns
  const statusSet = new Set();
  const tasks = [];
  const labelsMap = new Map();

  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    const title = row[titleIdx]?.trim();
    if (!title) continue;

    const rawStatus = statusIdx !== -1 && row[statusIdx] ? row[statusIdx].trim() : "To Do";
    statusSet.add(rawStatus || "To Do");

    const description = descIdx !== -1 && row[descIdx] ? row[descIdx].trim() : null;
    const priority = prioIdx !== -1 ? normalizePriority(row[prioIdx]) : "none";
    const dueDate = dueIdx !== -1 ? parseDate(row[dueIdx]) : null;
    const startDate = startIdx !== -1 ? parseDate(row[startIdx]) : null;
    const estimate = estimateIdx !== -1 ? parseEstimate(row[estimateIdx]) : null;

    // Parse labels
    const taskLabels = [];
    if (labelIdx !== -1 && row[labelIdx]) {
      const raw = row[labelIdx];
      const parts = raw.split(/[,;|]/).map((l) => l.trim()).filter(Boolean);
      parts.forEach((lbl) => {
        if (!labelsMap.has(lbl.toLowerCase())) {
          labelsMap.set(lbl.toLowerCase(), {
            name: lbl,
            color: LABEL_COLORS[labelsMap.size % LABEL_COLORS.length],
          });
        }
        taskLabels.push(lbl);
      });
    }

    tasks.push({
      title,
      description,
      columnName: rawStatus || "To Do",
      priority,
      dueDate,
      startDate,
      estimate,
      subtasks: [],
      labels: taskLabels,
    });
  }

  // Build columns
  let columnNames = Array.from(statusSet);
  if (columnNames.length === 0) {
    columnNames = ["To Do", "In Progress", "Done"];
  }

  const columns = columnNames.map((name, idx) => {
    const lower = name.toLowerCase();
    const type = lower.includes("done") || lower.includes("closed") || lower.includes("completed") || lower.includes("resolved")
      ? "done"
      : lower.includes("progress") || lower.includes("doing") || lower.includes("in review") || lower.includes("testing")
        ? "in_progress"
        : "todo";
    return {
      name,
      color: FALLBACK_COLUMN_COLORS[idx % FALLBACK_COLUMN_COLORS.length],
      type,
    };
  });

  return {
    platform,
    boardName,
    columns,
    tasks,
    labels: Array.from(labelsMap.values()),
  };
}

/* Master Auto-Detector and Parser */
export function detectAndParseBoard(content, fileName = "") {
  const trimmed = content.trim();

  // Try JSON (Trello)
  if (trimmed.startsWith("{") || fileName.endsWith(".json")) {
    try {
      const json = JSON.parse(trimmed);
      if (json.cards || json.lists || json.id) {
        return parseTrelloJSON(json, fileName.replace(/\.json$/i, ""));
      }
    } catch (e) {
      if (fileName.endsWith(".json")) {
        throw new Error("Invalid JSON format in " + fileName + ": " + e.message);
      }
    }
  }

  // Parse as CSV
  return parseBoardCSV(trimmed, fileName);
}

