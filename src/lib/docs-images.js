/**
 * Screenshot manifest for /docs — keyed by the exact heading text it belongs to.
 *
 * Deliberately NOT in relay-knowledge.js: that file is injected verbatim into
 * the Ask AI system prompt, so image markup there would pollute every API call
 * and break the byte-identical prompt guarantee. This file is imported only by
 * the docs renderer.
 *
 * How to add a screenshot:
 *   1. Drop the file in public/images/docs/  (e.g. views-and-filters.png)
 *   2. Add an entry below with the SAME heading text as in relay-knowledge.js
 *
 * The renderer skips any entry whose file is missing, so you can add entries
 * before the screenshots exist — nothing breaks, the image just doesn't render
 * yet. Prefer PNG at ~1600px wide for crispness on retina displays.
 *
 * `caption` is optional. `after` defaults to "heading" (image sits directly
 * under the heading, before the prose) — set it to "section" to push the image
 * to the end of that section instead.
 */

export const DOCS_IMAGES = {
  "Navigation (left sidebar)": [
    {
      src: "/images/docs/navigation.png",
      alt: "Relay sidebar showing Dashboard, My Tasks, Reports, Forms, Notes, Chat, Projects, Teams, Inbox and Settings",
      caption: "The sidebar — every page in Relay is one click away.",
      after: "heading",
    },
  ],
  "Projects and boards": [
    {
      src: "/images/docs/board.png",
      alt: "A Relay board with columns of task cards",
      caption: "A board reads left to right; tasks move between columns.",
      after: "heading",
    },
  ],
  "Tasks": [
    {
      src: "/images/docs/task-modal.png",
      alt: "The Relay task modal with subtasks, comments, attachments and time tracking",
      caption: "The task modal — subtasks, comments, attachments, dependencies and time tracking all live here.",
      after: "heading",
    },
  ],
  "Views and filters (common question)": [
    {
      src: "/images/docs/filter.png",
      alt: "The board toolbar Filter menu with label, assignee, due date, column, priority and sprint options",
      caption: "Board toolbar → Filter narrows the board.",
      after: "heading",
    },
    {
      src: "/images/docs/views.png",
      alt: "The Views menu with Save current filters and a list of saved views",
      caption: "Open Views (bookmark icon) → Save current filters to keep that setup.",
      after: "section",
    },
  ],
  "Chat": [
    {
      src: "/images/docs/chat.png",
      alt: "Relay chat with channels, direct messages and file attachments",
      caption: "Channels plus private direct messages, with file attachments up to 10 MB.",
      after: "heading",
    },
  ],
  "AI features": [
    {
      src: "/images/docs/ai-assistant.png",
      alt: "The Ask AI assistant answering a question about the current board",
      caption: "Ask AI in the top bar, or press Ctrl/Cmd+J.",
      after: "heading",
    },
  ],
  "Integrations": [
    {
      src: "/images/docs/integrations.png",
      alt: "Settings → Integrations showing GitHub, Google Calendar and Linear",
      caption: "Settings → Integrations connects GitHub, Google Calendar and Linear.",
      after: "heading",
    },
  ],
  "Account and security": [
    {
      src: "/images/docs/account.png",
      alt: "Settings → Account with profile, password, active sessions, export and delete",
      caption: "Settings → Account: profile, password, active sessions, export and delete.",
      after: "heading",
    },
  ],
};

/**
 * @param {string} heading exact heading text from relay-knowledge.js
 * @returns {Array<{src:string,alt:string,caption?:string,after?:string}>}
 */
export function imagesFor(heading) {
  return DOCS_IMAGES[heading] || [];
}