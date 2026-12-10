<div align="center">
 
# 🚀 Relay
 
### Real-time project management and team collaboration, all in one workspace.
 
Visual boards. Sprint planning. Rich collaborative notes. Public intake forms.
Live two-way GitHub and Linear sync. Built to keep your whole team moving.
 
![Next.js](https://img.shields.io/badge/Next.js-16-black?style=for-the-badge&logo=nextdotjs)
![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-Ready-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-ORM-2D3748?style=for-the-badge&logo=prisma)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)
![Tailwind](https://img.shields.io/badge/Tailwind-CSS-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-green?style=for-the-badge)
 
[Live Demo](https://your-demo-url.com) · [Report a Bug](https://github.com/your-username/Relay/issues) · [Request a Feature](https://github.com/your-username/Relay/issues)
 
</div>
 
---
 
![Relay Board Screenshot](./docs/screenshots/board.png)
 
> Replace the image above with a screenshot or short GIF of your Kanban board in action.
 
---
 
## 📖 Table of Contents
 
- [About](#-about)
- [Features](#-features)
- [Tech Stack](#-tech-stack)
- [How It Fits Together](#-how-it-fits-together)
- [Getting Started](#-getting-started)
- [Environment Variables](#-environment-variables)
- [Integrations Setup](#-integrations-setup)
- [Roles and Permissions](#-roles-and-permissions)
- [Security](#-security)
- [Deployment](#-deployment)
- [Contributing](#-contributing)
- [License](#-license)
- [Author](#-author)
 
---
 
## ✨ About
 
Relay is a modern, real-time project management and team collaboration platform built with **Next.js**, **Prisma**, **PostgreSQL**, and **Pusher**.
 
It combines visual project tracking, sprint planning, rich collaborative notes, public intake forms, and live two-way developer integrations (GitHub and Linear) into one unified workspace. Instead of jumping between five tools, your team plans, builds, discusses, and ships from a single place.
 
---
 
## 🎯 Features
 
### 1. Multi-View Boards and Task Management
 
- **Kanban Board:** smooth drag-and-drop across columns, collapsible columns, WIP limits, bulk selection and actions, and Focus mode
- **List, Calendar and Gantt views:** switch between them seamlessly
- **Rich task details:** subtasks, interactive markdown checklists, file attachments, story point estimates, priorities, recurring tasks, custom fields, approval workflows, and time tracking
- **Saved views and command palette:** filter by assignee, labels, priority, due date, or sprint, save custom views, and navigate with `Cmd/Ctrl + K`
 
### 2. Sprints and Cycles
 
- Create time-boxed sprints with goals, start and end dates, and live progress bars
- Filter boards by **Active Sprint**, **Planned Sprint**, or **Backlog**
- Complete sprints with automatic rollover of unfinished tasks
 
### 3. Live Two-Way Integrations
 
| Integration | What it does |
| --- | --- |
| **GitHub** (1-click OAuth) | Connect repositories to auto-sync issues and PRs. Closing or merging syncs both ways |
| **Linear** (1-click OAuth) | Auto-sync issues into a dedicated Inbox column with two-way completion and comment sync |
| **Google Calendar** | Two-way sync of task due dates |
| **Slack and Microsoft Teams** | Webhook notifications for assignments, mentions, comments, and approvals |
 
### 4. Notes, Forms, Reports and AI Assistant
 
- **Collaborative Notes:** rich TipTap editor with tables, checklists, slash commands, and Word (`.docx`) import and export
- **Public Intake Forms:** shareable forms at `/forms/[slug]` that create tasks and notify the team
- **Reports and Analytics:** burndown chart, team workload, and time tracking summaries
- **Built-in AI Assistant:** generate project breakdowns and task descriptions via OpenRouter or Google Gemini
 
### 5. Real-Time Collaboration, Auth and Notifications
 
- **Real-time sync:** instant board updates, live comments, emoji reactions, and @mentions via Pusher Channels
- **Scheduled emails:** branded HTML transactional emails, plus daily due-date reminders and digests
- **Security and access control:** email/OTP verification, Google SSO, active session management, role-based access, and HMAC-verified webhooks
 
---
 
## 🧰 Tech Stack
 
| Layer | Tools |
| --- | --- |
| **Framework** | Next.js 16 (App Router, Turbopack), React 19 |
| **Styling** | Tailwind CSS, Framer Motion, Lucide Icons |
| **Database and ORM** | PostgreSQL (Neon), Prisma ORM |
| **Realtime** | Pusher Channels |
| **Rich Text and Drag/Drop** | TipTap Editor, `@dnd-kit` |
| **Auth and Security** | `jose` (JWT sessions), `bcryptjs`, OAuth 2.0 (Google, GitHub, Linear) |
| **Email** | Nodemailer / Resend |
| **AI** | OpenRouter / Google Gemini |
 
---
 
## 🗺 How It Fits Together
 
```mermaid
flowchart LR
    U[Browser] --> N[Next.js App Router]
    N --> P[(PostgreSQL via Prisma)]
    N <--> R[Pusher Channels]
    R --> U
    N <--> G[GitHub]
    N <--> L[Linear]
    N <--> C[Google Calendar]
    N --> S[Slack / Teams webhooks]
    N --> E[Email: Nodemailer / Resend]
    N --> A[AI: OpenRouter / Gemini]
```
 
---
 
## 🏁 Getting Started
 
### Prerequisites
 
- **Node.js** 18.18 or higher (check the Next.js 16 docs for the exact minimum)
- **npm**
- A **PostgreSQL** database (a free [Neon](https://neon.tech) project works great)
- A **Pusher Channels** app for realtime updates
 
### 1. Clone and install
 
```bash
git clone https://github.com/your-username/Relay.git
cd Relay
npm install
```
 
### 2. Configure environment variables
 
```bash
cp .env.example .env
```
 
Open `.env` and fill in your credentials. See the [Environment Variables](#-environment-variables) section below for what each key does.
 
### 3. Push the database schema and run
 
```bash
npx prisma db push
npx prisma generate
npm run dev
```
 
Open [http://localhost:3000](http://localhost:3000) in your browser. 🎉
 
---
 
## 🔐 Environment Variables
 
Never commit your real `.env` file. Only `.env.example` (with empty or dummy values) belongs in the repo.
 
### Core (required)
 
| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string (for example, from Neon) |
| `JWT_SECRET` | Long random string used to sign sessions and OAuth state |
| `NEXT_PUBLIC_APP_URL` | `http://localhost:3000` locally, or your production URL |
 
### Email
 
| Variable | Purpose |
| --- | --- |
| `EMAIL_PROVIDER` | Which email provider to use |
| `SMTP_USER` | Email account username |
| `SMTP_PASS` | Email account password or app password |
 
### Realtime (Pusher)
 
| Variable | Purpose |
| --- | --- |
| `PUSHER_APP_ID` | Pusher app ID |
| `PUSHER_KEY` | Pusher key (server) |
| `PUSHER_SECRET` | Pusher secret |
| `PUSHER_CLUSTER` | Pusher cluster (server) |
| `NEXT_PUBLIC_PUSHER_KEY` | Pusher key (client) |
| `NEXT_PUBLIC_PUSHER_CLUSTER` | Pusher cluster (client) |
 
### Integrations (optional)
 
| Variable | Purpose |
| --- | --- |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `GITHUB_WEBHOOK_SECRET` | GitHub OAuth and webhooks |
| `LINEAR_CLIENT_ID`, `LINEAR_CLIENT_SECRET`, `LINEAR_WEBHOOK_SECRET` | Linear OAuth and webhooks |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google SSO and Calendar sync |
 
### Scheduled jobs
 
| Variable | Purpose |
| --- | --- |
| `CRON_SECRET` | Bearer secret protecting cron endpoints |
| `DIGEST_CRON_SECRET` | Bearer secret protecting the daily digest endpoint |
 
---
 
## 🔌 Integrations Setup
 
Each integration is optional. Relay runs fine without them, and you can add them one at a time.
 
<details>
<summary><b>GitHub</b></summary>
 
1. Create an OAuth App in your GitHub developer settings.
2. Set the callback URL to your Relay app URL (matching `NEXT_PUBLIC_APP_URL`).
3. Add `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, and `GITHUB_WEBHOOK_SECRET` to `.env`.
4. Connect a repository from inside Relay with the 1-click OAuth flow.
 
</details>
 
<details>
<summary><b>Linear</b></summary>
 
1. Create an OAuth application in your Linear workspace settings.
2. Add `LINEAR_CLIENT_ID`, `LINEAR_CLIENT_SECRET`, and `LINEAR_WEBHOOK_SECRET` to `.env`.
3. Connect Linear from inside Relay. Issues will flow into a dedicated Inbox column.
 
</details>
 
<details>
<summary><b>Google (SSO and Calendar)</b></summary>
 
1. Create OAuth credentials in the Google Cloud Console.
2. Add `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` to `.env`.
3. Enable sign-in with Google and two-way due-date sync from inside Relay.
 
</details>
 
<details>
<summary><b>Slack and Microsoft Teams</b></summary>
 
Add your incoming webhook URL from inside Relay to receive notifications for assignments, mentions, comments, and approvals.
 
</details>
 
---
 
## 👥 Roles and Permissions
 
| Role | Typical access |
| --- | --- |
| **Owner** | Full control of the workspace |
| **Admin** | Manage members, boards, and settings |
| **Editor** | Create and edit tasks, notes, and sprints |
| **Viewer** | Read-only access |
 
---
 
## 🛡 Security
 
- Email/OTP verification and Google SSO
- JWT sessions signed with `jose`, passwords hashed with `bcryptjs`
- Active session management
- Role-based access control
- HMAC-verified webhooks for GitHub and Linear
- Bearer-secret protected cron endpoints
 
Found a vulnerability? Please open a private security advisory on GitHub instead of a public issue.
 
---
 
## ☁️ Deployment
 
Relay is a standard Next.js app, so it deploys well to platforms like Vercel.
 
1. Push your repo to GitHub.
2. Import it into your hosting platform.
3. Add all environment variables from the section above.
4. Set `NEXT_PUBLIC_APP_URL` to your production URL.
5. Run `npx prisma db push` against your production database.
6. Point your scheduled jobs at the cron endpoints using `CRON_SECRET` and `DIGEST_CRON_SECRET`.
 
---
 
## 🤝 Contributing
 
Contributions are welcome.
 
1. Fork the repository
2. Create your feature branch: `git checkout -b feature/amazing-feature`
3. Commit your changes: `git commit -m "Add amazing feature"`
4. Push to the branch: `git push origin feature/amazing-feature`
5. Open a Pull Request
 
For big changes, please open an issue first so we can talk it through.
 
---
 
## 📄 License
 
Distributed under the **MIT License**. See [`LICENSE`](./LICENSE) for details.
 
---
 
## 👤 Author
 
**Kenechukwu Nzegwu Analiefo**
 
Port Harcourt, Nigeria
 
[Portfolio](https://your-portfolio.com) · [GitHub](https://github.com/your-username) · [LinkedIn](https://linkedin.com/in/your-handle)
 
---
 
<div align="center">
 
If Relay helps you, drop a ⭐ on the repo. It means a lot!
 
</div>
 
