<div align="center">
  <img src="public/images/logo-full-black.png" alt="Relay Logo" width="180" />
  <br />
  <h3>Keep work moving.</h3>
  <p>
    A modern, real-time project management and team collaboration platform built with Next.js, Prisma, PostgreSQL, and Pusher.
  </p>
</div>

---

<!-- SCREENSHOT 1: Hero / Kanban Board Overview -->
<!-- Replace the path below with a screenshot of your main Kanban board (/dashboard) with columns, labels, and a GitHub/Linear badge visible -->
![Relay Kanban Board](docs/screenshots/board-kanban.png)

## Overview

**Relay** combines visual project tracking, sprint planning, rich collaborative notes, public intake forms, and live two-way developer integrations (**GitHub** & **Linear**) into one fast, unified workspace.

---

## Key Features

### 1. Multi-View Boards & Task Management
- **Kanban Board:** Smooth drag-and-drop across columns (`@dnd-kit`), collapsible columns, WIP limits, bulk selection/actions, and Focus mode.
- **List, Calendar & Gantt Views:** Switch seamlessly between Kanban, structured List, month-grid Calendar (with drag-to-reschedule), and Gantt timeline with dependency arrows (`Blocked by`).
- **Rich Task Details:** Subtasks, interactive markdown checklists, file attachments, story point estimates, priorities, recurring tasks, custom fields, approval workflows, and time tracking.
- **Saved Views & Command Palette:** Filter by assignee, labels, priority, due date, or sprint, save custom views, and navigate fast with `Cmd/Ctrl + K`.

<!-- SCREENSHOT 2: Task Detail Modal or Gantt View -->
<!-- Capture the Task Detail Modal open on a task with subtasks/markdown checkboxes or the Gantt timeline view -->
![Relay Task & Gantt View](docs/screenshots/task-detail-gantt.png)

### 2. Sprints & Cycles
- Create time-boxed **Sprints** with goals, start/end dates, and live task/story-point progress bars.
- Filter boards by **Active Sprint**, **Planned Sprint**, or **Backlog**.
- Complete sprints with automatic **unfinished-task rollover** to the Backlog or next planned sprint.

<!-- SCREENSHOT 3: Sprints Manager Modal -->
<!-- Capture the Sprints & Cycles modal (/dashboard -> Sprints -> Manage sprints...) -->
![Relay Sprints & Cycles](docs/screenshots/sprints-modal.png)

### 3. Live Two-Way Integrations (GitHub, Linear, Google Calendar, Slack/Teams)
- **GitHub (1-Click OAuth):** Connect any repository to auto-sync open issues & Pull Requests into a dedicated auto-appearing **`GitHub`** Inbox column. Closing a task in Relay closes the issue/PR on GitHub; merging on GitHub moves the card to **Done** in real time via webhooks + Pusher. Comments and checklist toggles sync both ways.
- **Linear (1-Click OAuth):** Connect a Linear team to auto-sync issues into a dedicated **`Linear`** Inbox column with clickable `TEAM-123` status badges and two-way completion/comment sync.
- **Google Calendar:** Two-way task due-date sync to your calendar.
- **Slack & Microsoft Teams:** Outgoing workspace webhook notifications for assignments, mentions, comments, and approvals.

<!-- SCREENSHOT 4: Workspace Integrations Settings -->
<!-- Capture /dashboard/settings/workspace showing GitHub & Linear connected cards -->
![Relay Integrations](docs/screenshots/integrations.png)

### 4. Notes, Public Forms, Reports & AI Assistant
- **Collaborative Notes:** Rich TipTap editor with tables, checklists, slash commands, and Word (`.docx`) import/export.
- **Public Intake Forms:** Shareable forms (`/forms/[slug]`) that automatically create tasks (with attachments) on your board and notify your team.
- **Reports & Analytics:** Burndown chart, team workload, and time tracking summaries (`/dashboard/reports`).
- **Built-in AI Assistant:** Generate project breakdowns and task descriptions via OpenRouter / Gemini.

<!-- SCREENSHOT 5: Notes or Reports Dashboard -->
<!-- Capture /dashboard/reports (Burndown & Workload) or /dashboard/notes -->
![Relay Reports & Notes](docs/screenshots/reports-notes.png)

### 5. Real-Time Collaboration, Auth & Notifications
- **Real-Time Sync:** Instant board updates, live comment threads, emoji reactions, and `@mentions` powered by Pusher Channels.
- **Scheduled Emails:** Branded HTML transactional emails (OTP verification, password reset, workspace invites, event notifications) plus daily due-date reminders (`/api/cron/reminders`) and daily digests (`/api/digest`).
- **Security & Access Control:** Email/OTP verification, Google SSO, active session management, role-based access (`owner`, `admin`, `editor`, `viewer`), HMAC-verified webhooks, and account data export/deletion.

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Framework** | Next.js 16 (App Router, Turbopack), React 19 |
| **Styling** | Tailwind CSS, Framer Motion, Lucide Icons |
| **Database & ORM** | PostgreSQL (Neon), Prisma ORM |
| **Realtime** | Pusher Channels |
| **Rich Text & Drag/Drop** | TipTap Editor, `@dnd-kit` |
| **Auth & Security** | `jose` (JWT sessions), `bcryptjs`, OAuth 2.0 (Google, GitHub, Linear) |
| **Email** | Nodemailer / Resend |
| **AI** | OpenRouter / Google Gemini |

---

## Getting Started

### 1. Clone & Install
```bash
git clone <your-repo-url>
cd Relay
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env` and fill in your credentials:
```bash
cp .env.example .env
```

Required / optional keys include:
- `DATABASE_URL` — PostgreSQL connection string (e.g. Neon)
- `JWT_SECRET` — Long random string for session & OAuth state signing
- `NEXT_PUBLIC_APP_URL` — `http://localhost:3000` (or your production URL)
- `EMAIL_PROVIDER`, `SMTP_USER`, `SMTP_PASS` — Email delivery
- `PUSHER_APP_ID`, `PUSHER_KEY`, `PUSHER_SECRET`, `PUSHER_CLUSTER`, `NEXT_PUBLIC_PUSHER_KEY`, `NEXT_PUBLIC_PUSHER_CLUSTER` — Realtime board updates
- `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `GITHUB_WEBHOOK_SECRET` — GitHub OAuth & webhooks
- `LINEAR_CLIENT_ID`, `LINEAR_CLIENT_SECRET`, `LINEAR_WEBHOOK_SECRET` — Linear OAuth & webhooks
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` — Google SSO & Calendar sync
- `CRON_SECRET`, `DIGEST_CRON_SECRET` — Bearer secrets for `/api/cron/reminders` and `/api/digest`

### 3. Push Database Schema & Run
```bash
npx prisma db push
npx prisma generate
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## License

MIT
