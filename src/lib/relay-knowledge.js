/**
 * Relay product knowledge base.
 *
 * Injected into the Ask AI system prompt so the assistant can answer
 * "how do I..." questions about the app itself, and honestly say when a
 * feature does not exist instead of inventing UI.
 *
 * Keep it factual and UI-accurate: every click path below should match what
 * is actually on screen. When a feature ships or moves, update it here —
 * this file is the single source of truth for both the assistant's product
 * knowledge AND the public /docs page.
 *
 * Structure:
 *   INTRO            shared opener
 *   AI_RULES_BODY    rules addressed to the model (AI only — never published)
 *   FEATURE_GUIDE    what Relay has, and where it lives (AI + /docs)
 *   LIMITATIONS      honest limits (AI + /docs)
 *
 * RELAY_KNOWLEDGE assembles all four for the AI prompt. RELAY_DOCS omits
 * AI_RULES_BODY and drops the section numbering, because "## 2." with no
 * "## 1." would read as a bug to a human.
 *
 * Image captions are described inline here (not in the AI prompt) so the
 * /docs renderer can pair them with screenshots without polluting the
 * model's context.
 *
 * This knowledge base mirrors the structure of the Relay Docs markdown
 * (see C:\Users\USER\Downloads\Relay Docs.md) for consistent terminology.
 */

const INTRO = `# Relay feature guide

Relay is a real-time project-management workspace: boards of tasks for a team,
plus chat, notes, forms, reports and integrations.`;

// Instructions to the model. Must never reach the public /docs page.
const AI_RULES_BODY = `- Use this guide to answer questions about Relay itself: "how do I...", "where is...",
  "can Relay...", "does Relay have...".
- Give the actual click path, e.g. "board toolbar -> Views -> Save current filters".
- If the feature is NOT described in this guide, say plainly that Relay does not have
  that feature yet. Do not invent menu items, buttons, settings or shortcuts.
- If you are not certain whether something exists, say you are not sure rather than
  guessing. Never fabricate a click path.
- Questions about the user's own tasks, boards or dates are answered from the live
  workspace context in this prompt, not from this guide. Keep the two separate.
- When a limitation is listed in section 3, be honest about it instead of promising
  behaviour the app does not have.`;

const FEATURE_GUIDE_BODY = `# Relay Docs

_**Relay Help and guides**_

## Introduction

[Relay Docs](#intro)

### Getting Started

[Quickstart](#quickstart) [Projects and boards](#projects) [Tasks](#tasks) [Members and roles](#team)

## Guides

[Saved views and filters](#views) [Sprints, time and reports](#sprints) [Notes](#notes) [Forms](#forms) [Chat and Inbox](#chat) [AI assistant](#ai) [Integrations](#integrations)

### Members and roles

_Invite people and decide what they can do._

#### Before you begin

_Only Owners and Admins can manage members. Decide the role each person needs before you invite them._

#### Invite people

_Go to **Settings**, then **Members** (also reachable from Teams). Invite by email or share an invite link._

1. Open **Members** and choose to invite.
2. Enter email addresses, or copy the invite link to send yourself.
3. Your teammate opens the invite, signs up or logs in, and joins the workspace.

#### Roles

| Role | Can do |
| --- | --- |
| Owner | Everything, including deleting the workspace |
| Admin | Everything except deleting the workspace |
| Editor | Create and edit work |
| Viewer | Read only |

#### Who can do what

| Action | Owner | Admin | Editor | Viewer |
| --- | --- | --- | --- | --- |
| View boards and notes | Yes | Yes | Yes | Yes |
| Create and edit tasks | Yes | Yes | Yes | No |
| Manage members and settings | Yes | Yes | No | No |
| Delete the workspace | Yes | No | No | No |

_**Tip** Give most teammates Editor. Keep Admin for the few people who manage the workspace, and use Viewer for clients or stakeholders who only need to watch progress._

#### Next Steps

[_Projects and boards_ Set up the work your team will share.](#projects) [_Account and security_ Manage your own sign in and data.](#account)

[Previous Tasks](#tasks)

[Next Saved views and filters](#views)

##### On this page

[Before you begin](#team) [Invite people](#team) [Roles](#team) [Who can do what](#team) [Next Steps](#team)

[Give feedback](mailto:kanzegwu@gmail.com?subject=Relay%20docs%20feedback)

### Projects and boards

_Set up the work your team will share._

_Before you begin_: Create a project from the Dashboard's **New project** button, or import from Trello, Jira or CSV. A board can be duplicated or exported as CSV / JSON.

_Board-level setup_ lives in **Settings → Board**: configure columns (including a "done" type for completed work), labels, custom fields, and the board document. Columns read left to right; tasks move between them naturally.

### Tasks

_A task has a title, description, priority (Urgent / High / Medium / Low / None), assignee, due date, estimate, labels, and a position on the board._ The task modal also supports: subtasks, checklists, comments with emoji reactions, attachments, custom fields, dependencies, time tracking, a repeat schedule, follow/unfollow, duplicate, and move to another board or column. Bulk selection lets you act on many tasks at once. Tasks you are assigned to appear under **My Tasks**.

#### Views and filters (common question)

The board toolbar **→ Filter** applies labels, assignee, due-date range, column, priority and sprint. To preserve that setup, open **Views** (bookmark icon next to Filter) and use **Save current filters** → type a name → Save view (or press Enter). Views are saved per board and per user, and they store the filters plus the sort field and direction. Apply a saved view by clicking its name in the Views menu; delete with the X that appears on hover.

#### Sprints and time tracking

Sprints group work into cycles and are created from the sprint menu in the board toolbar (**Manage sprints...**). Tasks carry an estimate, and the task modal has a timer and manual time entries; time is summarised in Reports.

### Notes

Notes (_/dashboard/notes_) are documents that can be reordered and edited individually (_/dashboard/notes/[id]_).

### Forms

Forms (_/dashboard/forms_) create public forms at _/forms/[slug]_ that anyone can submit to without an account. File answers allow up to 5 files per question, 10 MB each. Submissions create tasks on a board.

### Chat and Inbox

Chat (_/dashboard/chat_) provides a workspace **#general** group channel plus private 1-on-1 **Direct Messages** with any teammate in the workspace. Messages deliver in real time via Pusher with unread counts, support file attachments up to 10 MB (with inline image previews), and let you link workspace tasks directly inside messages. Direct messages and task mentions also raise **Inbox** notifications.

_Inbox, notifications and digests_: Inbox collects notifications. **Settings → Notifications** controls which events notify you (in-app and email). Scheduled digests and due-date reminders run automatically.

### AI assistant

_Ask AI_ (top bar, or **Ctrl+J**) is a chat assistant that can see the current workspace, board, columns, tasks, priorities, due dates and your assigned tasks.

- **Task breakdown** splits a task into subtasks from the task modal.
- **New project** can generate a board structure from a plain-language description.
- AI needs **OPENROUTER_API_KEY** (or **GEMINI_API_KEY**) configured; if neither is set the assistant replies with a configuration error.

### Integrations

- **Slack & Microsoft Teams (_Settings → Integrations_):** Connect Slack in one click via **Connect Slack** OAuth (picking your Slack workspace and channel) or paste a custom Slack / Microsoft Teams webhook URL. Toggle which events (task assigned, new comment, mention, approval requested) post to the channel, send a test message, or disconnect at any time.
- **GitHub (_Settings → Workspace / Integrations_):** Connect via OAuth, link repositories, and sync issues into a dedicated **GitHub Inbox** column that appears automatically when open issues arrive and disappears when cleared or moved; moving an issue to Done closes it on GitHub.
- **Linear (_Settings → Workspace / Integrations_):** Connect via OAuth, link a team, and sync issues two-way with a dedicated **Linear Inbox** column.
- **Google Calendar (_Settings → Integrations_):** Two-way sync for task due dates.
- **GitHub & Google Sign-In:** Available on _/login_ and _/signup_, linking accounts by email and importing profile avatars.

### Documentation

Public 3-pane documentation lives at _/docs_ (linked in the navbar and footer), featuring grouped guides, an On This Page rail, theme toggle, and **Ctrl/Cmd+K** search.

### Account and security

_Settings → Account_: name, email, avatar, change password, active sessions, export your data, and delete your account. Sign-up requires email verification; there is forgot-password and reset-password flows.

### Appearance

Dark / light theme toggle is in the top bar. Focus mode hides chrome for single-task work.

## Reference

### Keyboard shortcuts

Press **?** for the searchable keyboard shortcut sheet. Ctrl+Cmd+J opens the AI assistant.

### Limits

- A saved view can only be created while at least one filter is active; sorting on its own does not offer the save box.
- Saved views are private to the user who created them and do not sync across boards.
- Chat attachments and task attachments are limited to 10 MB.
- Forms allow at most 5 files per question.
- Public forms, invite links and Slack/GitHub/Google/Linear OAuth require their respective environment configuration to be enabled on the deployment.
- The assistant can read up to 60 tasks of the current board and 15 of your assigned tasks; it cannot see archived boards or other workspaces.

### Troubleshooting

Found something out of date? [Edit this page on GitHub](https://github.com/Damian2025625/Relay/blob/main/src/lib/relay-knowledge.js).

## Known limitations

- A saved view can only be created while at least one filter is active; sorting on its own does not offer the save box.
- Saved views are private to the user who created them and do not sync across boards.
- Chat attachments and task attachments are limited to 10 MB.
- Forms allow at most 5 files per question.
- Public forms, invite links and Slack/GitHub/Google/Linear OAuth require their respective environment configuration to be enabled on the deployment.
- The assistant can read up to 60 tasks of the current board and 15 of your assigned tasks; it cannot see archived boards or other workspaces. *`;

const LIMITATIONS_BODY = `- A saved view can only be created while at least one filter is active; sorting on
  its own does not offer the save box.
- Saved views are private to the user who created them and do not sync across boards.
- Chat attachments and task attachments are limited to 10 MB.
- Forms allow at most 5 files per question.
- Public forms, invite links and GitHub/Google/Linear OAuth require their respective
  environment configuration to be enabled on the deployment.
- The assistant can read up to 60 tasks of the current board and 15 of your assigned
  tasks; it cannot see archived boards or other workspaces.`;

 /** Everything the model sees, including how to behave. */
export const RELAY_KNOWLEDGE = [
  INTRO,
  `## 1. How to use this guide (rules)\n\n${AI_RULES_BODY}`,
  `## 2. Feature guide\n\n${FEATURE_GUIDE_BODY}`,
  `## 3. Known limitations (be honest about these)\n\n${LIMITATIONS_BODY}`,
].join("\n\n");

 /**
  * What the public /docs page renders: the same feature guide and limitations,
  * minus the instructions to the model and without section numbering.
  */
export const RELAY_DOCS = [
  INTRO,
  `## Feature guide\n\n${FEATURE_GUIDE_BODY}`,
  `## Known limitations\n\n${LIMITATIONS_BODY}`,
].join("\n\n");