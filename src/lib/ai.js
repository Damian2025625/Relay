/**
 * Relay AI Engine
 * Primary Provider: OpenRouter (with automatic model fallback)
 * Secondary Provider: Google Gemini or OpenAI direct fallback
 */

const OPENROUTER_API_URL = "https://openrouter.ai/api/v1/chat/completions";
const GEMINI_API_URL = "https://generativelanguage.googleapis.com/v1beta/models";

/**
 * Clean and parse JSON from an LLM response string
 */
export function parseJSONResponse(text) {
  if (!text) return null;
  let clean = text.trim();
  // Strip ```json ... ``` or ``` ... ```
  if (clean.startsWith("```")) {
    clean = clean.replace(/^```(?:json)?\s*\n?/, "").replace(/\n?```\s*$/, "");
  }
  clean = clean.trim();
  try {
    return JSON.parse(clean);
  } catch (err) {
    // Attempt to extract the first valid JSON block
    const firstBrace = clean.indexOf("{");
    const lastBrace = clean.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
      try {
        return JSON.parse(clean.substring(firstBrace, lastBrace + 1));
      } catch {}
    }
    const firstBracket = clean.indexOf("[");
    const lastBracket = clean.lastIndexOf("]");
    if (firstBracket !== -1 && lastBracket !== -1 && lastBracket > firstBracket) {
      try {
        return JSON.parse(clean.substring(firstBracket, lastBracket + 1));
      } catch {}
    }
    throw new Error(`Failed to parse AI JSON response: ${err.message}`);
  }
}

/**
 * Primary caller: OpenRouter
 */
async function callOpenRouter({ systemPrompt, userPrompt, responseFormat = "json" }) {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    throw new Error("OPENROUTER_API_KEY is not configured");
  }

  const primaryModel = process.env.OPENROUTER_MODEL || "nvidia/nemotron-3.5-super-vl:free";
  const backupModel = process.env.OPENROUTER_BACKUP_MODEL || "nvidia/nemotron-3.5-lightning:free";
  const models = [primaryModel, backupModel].filter(Boolean);

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://relay.app";

  const payload = {
    models,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ],
    temperature: 0.3,
  };

  if (responseFormat === "json") {
    payload.response_format = { type: "json_object" };
  }

  const res = await fetch(OPENROUTER_API_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "HTTP-Referer": appUrl,
      "X-Title": "Relay AI Assistant",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(45_000),
  });

  if (!res.ok) {
    const errorBody = await res.text().catch(() => "");
    throw new Error(`OpenRouter returned HTTP ${res.status}: ${errorBody}`);
  }

  const data = await res.json();
  const content = data?.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error("OpenRouter returned an empty response");
  }
  return content;
}

/**
 * Secondary backup caller: Direct Google Gemini
 */
async function callDirectGemini({ systemPrompt, userPrompt, responseFormat = "json" }) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured");
  }

  const model = "gemini-2.5-flash";
  const url = `${GEMINI_API_URL}/${model}:generateContent?key=${apiKey}`;

  const payload = {
    contents: [
      {
        role: "user",
        parts: [{ text: `${systemPrompt}\n\nTask:\n${userPrompt}` }],
      },
    ],
    generationConfig: {
      temperature: 0.2,
      responseMimeType: responseFormat === "json" ? "application/json" : "text/plain",
    },
  };

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(45_000),
  });

  if (!res.ok) {
    const errorBody = await res.text().catch(() => "");
    throw new Error(`Gemini direct returned HTTP ${res.status}: ${errorBody}`);
  }

  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    throw new Error("Gemini returned an empty response");
  }
  return text;
}

/**
 * Universal AI Completion with automatic failover
 */
export async function completeAI({ systemPrompt, userPrompt, responseFormat = "json" }) {
  const errors = [];

  // 1. Try OpenRouter first (with built-in multi-model fallback)
  if (process.env.OPENROUTER_API_KEY) {
    try {
      return await callOpenRouter({ systemPrompt, userPrompt, responseFormat });
    } catch (err) {
      console.warn("OpenRouter invocation failed, checking backup providers:", err.message);
      errors.push(`OpenRouter: ${err.message}`);
    }
  }

  // 2. Try direct Google Gemini fallback if available
  if (process.env.GEMINI_API_KEY) {
    try {
      return await callDirectGemini({ systemPrompt, userPrompt, responseFormat });
    } catch (err) {
      console.warn("Direct Gemini invocation failed:", err.message);
      errors.push(`Gemini: ${err.message}`);
    }
  }

  if (errors.length === 0) {
    throw new Error("No AI API keys configured. Please add OPENROUTER_API_KEY or GEMINI_API_KEY in your .env file.");
  }

  throw new Error(`All AI providers failed: ${errors.join("; ")}`);
}

/**
 * Feature 1: AI Project & Roadmap Generator
 */
export async function generateProjectPlan({ prompt, workspaceName }) {
  const systemPrompt = `You are Relay's senior agile product architect.
You turn high-level project goals or user briefs into structured, production-ready Kanban boards.
You MUST output ONLY a valid JSON object matching this exact schema:

{
  "name": "Project Name (concise, clear, max 40 chars)",
  "description": "One or two sentences explaining the scope and objective",
  "emoji": "Single relevant emoji icon, e.g. 🚀, 🎨, 📱, 🛡️",
  "columns": [
    {
      "name": "Column Name (e.g. Backlog, In Progress, Review, Done)",
      "type": "todo" | "in_progress" | "done"
    }
  ],
  "tasks": [
    {
      "title": "Clear actionable task title",
      "description": "Brief description with acceptance criteria or requirements",
      "priority": "urgent" | "high" | "medium" | "low" | "none",
      "columnName": "Name of the column this task starts in (usually first or second column)",
      "estimate": 4, // estimated hours as a number (e.g. 2, 4, 8)
      "subtasks": ["Subtask 1", "Subtask 2", "Subtask 3"]
    }
  ]
}

Guidelines:
- Create 4 to 6 logical workflow columns (make sure exactly one has type "done").
- Create 5 to 10 realistic, high-quality starter tasks spread logically.
- Make subtasks concrete and actionable.
- Ensure the JSON is 100% valid.`;

  const userPrompt = `Workspace: ${workspaceName || "Default Workspace"}
Project Brief / Goal:
"${prompt}"

Generate the complete project board structure and initial tasks.`;

  const raw = await completeAI({ systemPrompt, userPrompt, responseFormat: "json" });
  return parseJSONResponse(raw);
}

/**
 * Feature 2: Task Breakdown ("Magic Breakdown")
 */
export async function generateTaskBreakdown({ title, description, boardName, columns = [] }) {
  const systemPrompt = `You are Relay's engineering & design task breakdown assistant.
Given a task title and optional context, generate a complete breakdown:
1. Enhanced clear description formatted in clean markdown (with Goals & Acceptance Criteria).
2. A checklist of 3 to 7 specific, actionable subtasks.
3. Recommended priority (urgent, high, medium, low, none).
4. Estimated time in hours.

You MUST output ONLY a valid JSON object matching this exact schema:
{
  "enhancedDescription": "Markdown string with context, specifications, and acceptance criteria",
  "priority": "urgent" | "high" | "medium" | "low" | "none",
  "estimate": 4.5,
  "subtasks": [
    "Subtask 1",
    "Subtask 2",
    "Subtask 3"
  ]
}`;

  const userPrompt = `Task Title: "${title}"
Current Description: "${description || "None provided"}"
Board Name: "${boardName || "Board"}"
Available Columns: ${columns.map((c) => c.name).join(", ") || "To Do, In Progress, Done"}

Generate the enhanced description, subtasks, priority, and estimate.`;

  const raw = await completeAI({ systemPrompt, userPrompt, responseFormat: "json" });
  return parseJSONResponse(raw);
}

