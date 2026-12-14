/**
 * Relay product knowledge base.
 *
 * Injected into the Ask AI system prompt so the assistant can answer
 * "how do I..." questions about the app itself, and honestly say when a
 * feature does not exist instead of inventing UI.
 *
 * Keep it factual and UI-accurate: every click path below should match what
 * is actually on screen. When a feature ships or moves, update it here —
 * this file is the single source of truth for the assistant's product knowledge.
 *
 * Structure:
 *   1. How to use this guide   (rules for the model)
 *   2. Feature guide           (what Relay has, and where it lives)
 *   3. Known limitations       (be honest about these)
 */

export const RELAY_KNOWLEDGE = `
# Relay feature guide

Relay is a real-time project-management workspace: boards of tasks for a team,
plus chat, notes, forms, reports and integrations.

## 1. How to use this guide (rules)

- Use this guide to answer questions about Relay itself: "how do I...", "where is...",
  "can Relay...", "does Relay have...".
- Give the actual click path, e.g. "board toolbar -> Views -> Save current filters".
- If the feature is NOT described in this guide, say plainly that Relay does not have
  that feature yet. Do not invent menu items, buttons, settings or shortcuts.
- If you are not certain whether something exists, say you are not sure rather than
  guessing. Never fabricate a click path.
- Questions about the user's own tasks, boards or dates are answered from the live
  workspace context in this prompt, not from this guide. Keep the two separate.
- When a limitation is listed in section 3, be honest about it instead of promising
  behaviour the app does not have.

## 2. Feature guide

### Navigation (left sidebar)
Dashboard (/dashboard) - My Tasks (/dashboard/tasks) - Reports (/dashboard/reports) -
Forms (/dashboard/forms) - Notes (/dashboard/notes) - Chat (/dashboard/chat) -
Teams (/dashboard/teams) - Inbox (/dashboard/inbox) - Settings (/dashboard/settings).
Global search lives in the top bar. A command palette opens with Ctrl/Cmd+K and can
jump to pages, boards, tasks, and run actions. Press ? for the searchable keyboard
shortcut sheet. Ctrl/Cmd+J opens the AI assistant.

### Workspace, members and roles
A user can belong to several workspaces. Settings -> Workspace manages the workspace;
Settings -> Members (also reachable from Teams) invites people by email or invite link
(/invite/[token]). Roles are Owner, Admin, Editor and Viewer: Owner can do everything
including deleting the workspace, Admin can manage everything except deleting the
workspace, Editor can create and modify work, Viewer can only read.

### Projects and boards
Projects are boards of tasks. Create one from the Dashboard's New project button,
or import from Trello, Jira or CSV. A board can be duplicated or exported (CSV / JSON).
Board-level setup lives in Settings -> Board: columns (with a "done" type for completed
work), labels, custom fields, and the board document. Columns read left to right;
tasks move between them.

### Tasks
A task has a title, description, priority (Urgent / High / Medium / Low / None),
assignee, due date, estimate, labels, and a position on the board. The task modal
also supports: subtasks, checklists, comments with emoji reactions, attachments,
custom fields, dependencies, time tracking, a repeat schedule, follow/unfollow,
duplicate, and move to another board or column. Bulk selection lets you act on many
tasks at once. Tasks you are assigned to appear under My Tasks.

### Views and filters (common question)
Board toolbar -> Filter applies labels, assignee, due-date range, column, priority and
sprint. To keep that setup: open Views (bookmark icon next to Filter) and use
"Save current filters" -> type a name -> Save view (or press Enter). Views are saved
per board and per user, and they store the filters plus the sort field and direction.
Apply one by clicking its name in the Views menu; delete with the X that appears on
hover.

### Sprints and time tracking
Sprints group work into cycles and are created from the sprint menu in the board
toolbar (Manage sprints...). Tasks carry an estimate, and the task modal has a timer
and manual time entries; time is summarised in Reports.

### Notes and Docs
Notes (/dashboard/notes) are documents that can be reordered and edited individually
(/dashboard/notes/[id]).

### Forms
Forms (/dashboard/forms) create public forms at /forms/[slug] that anyone can submit
to without an account. File answers allow up to 5 files per question, 10 MB each.
Submissions create tasks on a board.

### Chat
Chat (/dashboard/chat) has channels plus private direct messages, with file
attachments up to 10 MB. The default channel is named "General chat" in the UI.
Messages and mentions raise Inbox notifications.

### Inbox, notifications and digests
Inbox collects notifications. Settings -> Notifications controls which events notify
you. Scheduled digests and due-date reminders run from cron endpoints.

### Reports
Reports (/dashboard/reports) summarise work across the workspace, including time
tracked.

### AI features
- Ask AI (top bar, or Ctrl/Cmd+J) is a chat assistant that can see the current
  workspace, board, columns, tasks, priorities, due dates and your assigned tasks.
- Task breakdown splits a task into subtasks from the task modal.
- New project can generate a board structure from a plain-language description.
- AI needs OPENROUTER_API_KEY (or GEMINI_API_KEY) configured; if neither is set the
  assistant replies with a configuration error.

### Integrations
Settings -> Integrations connects GitHub, Google Calendar and Linear. GitHub can link
repositories, import issues as tasks and sync via webhooks; Linear and Google sync
two-way. OAuth sign-in with GitHub and Google is available on the login and signup
pages.

### Account and security
Settings -> Account: name, email, avatar, change password, active sessions, export
your data, and delete your account. Sign-up requires email verification; there is
forgot-password and reset-password flows.

### Appearance
Dark / light theme toggle is in the top bar. Focus mode hides chrome for
single-task work.

## 3. Known limitations (be honest about these)

- A saved view can only be created while at least one filter is active; sorting on
  its own does not offer the save box.
- Saved views are private to the user who created them and do not sync across boards.
- Chat attachments and task attachments are limited to 10 MB.
- Forms allow at most 5 files per question.
- Public forms, invite links and GitHub/Google/Linear OAuth require their respective
  environment configuration to be enabled on the deployment.
- The assistant can read up to 60 tasks of the current board and 15 of your assigned
  tasks; it cannot see archived boards or other workspaces.
`.trim();
