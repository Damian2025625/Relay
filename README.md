<div align="center">

# Relay

**Plan sprints, track tasks, write notes, and sync GitHub and Linear from one real-time workspace.**

A project management and team collaboration platform built with Next.js, Prisma, PostgreSQL, and Pusher.

![Next.js 16](https://img.shields.io/badge/Next.js-16-black?style=for-the-badge&logo=nextdotjs)
![React 19](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![Prisma](https://img.shields.io/badge/Prisma-ORM-2D3748?style=for-the-badge&logo=prisma)
![License MIT](https://img.shields.io/badge/License-MIT-green?style=for-the-badge)

[Live Demo](https://your-demo-url.com) · [Watch the Demo Video](https://youtube.com/watch?v=YOUR_VIDEO_ID) · [Report a Bug](https://github.com/your-username/Relay/issues)

</div>

![Relay Kanban board with drag-and-drop columns, sprint progress bar, and live task updates](./docs/screenshots/board.png)

## Why Relay

Most teams run their work across a board tool, a notes app, a forms tool, and a separate sync for GitHub issues. Relay puts all of it in one place:

- **See work your way** with Kanban, List, Calendar, and Gantt views
- **Ship in cycles** with sprints, goals, and automatic rollover of unfinished tasks
- **Stay in sync** with two-way GitHub, Linear, and Google Calendar integrations
- **Write together** in a rich notes editor with Word (`.docx`) import and export
- **Collect work** from anyone through public intake forms that become tasks

## Features

| Area | What you get |
| --- | --- |
| **Boards** | Drag-and-drop Kanban, collapsible columns, WIP limits, bulk actions, Focus mode, saved views, and a `Cmd/Ctrl + K` command palette |
| **Tasks** | Subtasks, markdown checklists, attachments, story points, priorities, recurring tasks, custom fields, approval workflows, and time tracking |
| **Sprints** | Time-boxed sprints with goals, dates, live progress bars, and Active, Planned, or Backlog filters |
| **Notes** | TipTap editor with tables, checklists, slash commands, and `.docx` import and export |
| **Forms** | Shareable public forms at `/forms/[slug]` that create tasks and notify the team |
| **Reports** | Burndown chart, team workload, and time tracking summaries |
| **AI Assistant** | Generate project breakdowns and task descriptions via OpenRouter or Google Gemini |
| **Realtime** | Instant board updates, live comments, emoji reactions, and @mentions via Pusher Channels |
| **Notifications** | Branded transactional emails, daily due-date reminders, and digests |

### Integrations

| Integration | What it does |
| --- | --- |
| **GitHub** | 1-click OAuth. Issues and PRs auto-sync, and closing or merging syncs both ways |
| **Linear** | 1-click OAuth. Issues land in a dedicated Inbox column with two-way completion and comment sync |
| **Google Calendar** | Two-way sync of task due dates |
| **Slack and Microsoft Teams** | Webhook notifications for assignments, mentions, comments, and approvals |

> [!NOTE]
> Every integration is optional. Relay works without them, so you can add them one at a time.

## Quick Start

You need a recent **Node.js** LTS release, a **PostgreSQL** database (a free [Neon](https://neon.tech) project works), and a **Pusher Channels** app.

```bash
git clone https://github.com/your-username/Relay.git
cd Relay
npm install
cp .env.example .env
```

Fill in `.env` (see [Configuration](#configuration)), then:

```bash
npx prisma db push
npx prisma generate
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and you are in.

> [!WARNING]
> Never commit your real `.env` file. Only `.env.example` with empty or dummy values belongs in the repo.

## Configuration

Start with the three core variables, then add the rest as you enable each feature.

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string (for example, from Neon) |
| `JWT_SECRET` | Long random string for signing sessions and OAuth state |
| `NEXT_PUBLIC_APP_URL` | `http://localhost:3000` locally, or your production URL |

<details>
<summary><b>Email</b></summary>

| Variable | Purpose |
| --- | --- |
| `EMAIL_PROVIDER` | Which email provider to use |
| `SMTP_USER` | Email account username |
| `SMTP_PASS` | Email account password or app password |

</details>

<details>
<summary><b>Realtime (Pusher)</b></summary>

| Variable | Purpose |
| --- | --- |
| `PUSHER_APP_ID` | Pusher app ID |
| `PUSHER_KEY` | Pusher key (server) |
| `PUSHER_SECRET` | Pusher secret |
| `PUSHER_CLUSTER` | Pusher cluster (server) |
| `NEXT_PUBLIC_PUSHER_KEY` | Pusher key (client) |
| `NEXT_PUBLIC_PUSHER_CLUSTER` | Pusher cluster (client) |

</details>

<details>
<summary><b>GitHub, Linear, and Google</b></summary>

| Variable | Purpose |
| --- | --- |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `GITHUB_WEBHOOK_SECRET` | GitHub OAuth and webhooks |
| `LINEAR_CLIENT_ID`, `LINEAR_CLIENT_SECRET`, `LINEAR_WEBHOOK_SECRET` | Linear OAuth and webhooks |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google SSO and Calendar sync |

</details>

<details>
<summary><b>Scheduled jobs</b></summary>

| Variable | Purpose |
| --- | --- |
| `CRON_SECRET` | Bearer secret protecting cron endpoints |
| `DIGEST_CRON_SECRET` | Bearer secret protecting the daily digest endpoint |

</details>

## How It Works

```mermaid
flowchart LR
    U[Browser] --> N[Next.js App Router]
    N --> P[(PostgreSQL via Prisma)]
    N <--> R[Pusher Channels]
    R --> U
    N <--> G[GitHub]
    N <--> L[Linear]
    N <--> C[Google Calendar]
    N --> S[Slack and Teams webhooks]
    N --> E[Nodemailer / Resend]
    N --> A[OpenRouter / Gemini]
```

## Tech Stack

| Layer | Tools |
| --- | --- |
| **Framework** | Next.js 16 (App Router, Turbopack), React 19 |
| **Styling** | Tailwind CSS, Framer Motion, Lucide Icons |
| **Database** | PostgreSQL (Neon), Prisma ORM |
| **Realtime** | Pusher Channels |
| **Editor and drag-and-drop** | TipTap, `@dnd-kit` |
| **Auth and security** | `jose` (JWT sessions), `bcryptjs`, OAuth 2.0 (Google, GitHub, Linear), email/OTP verification, HMAC-verified webhooks, role-based access (owner, admin, editor, viewer) |
| **Email** | Nodemailer / Resend |
| **AI** | OpenRouter / Google Gemini |

## FAQ

**Do I need GitHub, Linear, or Google set up to use Relay?**
No. Those integrations are optional and each one is enabled with its own environment variables.

**Can I import and export Word documents?**
Yes. The notes editor supports `.docx` import and export.

**Which database does Relay use?**
PostgreSQL through Prisma. The examples use a free Neon database, but any PostgreSQL connection string works.

**What roles does Relay support?**
Owner, admin, editor, and viewer.

**Is Relay free to use?**
Yes. It is released under the MIT License.

## Contributing

Pull requests are welcome. For big changes, open an issue first so we can talk it through.

1. Fork the repo
2. Create a branch: `git checkout -b feature/your-feature`
3. Commit your changes: `git commit -m "Add your feature"`
4. Push and open a Pull Request

Found a security issue? Please report it through a private GitHub security advisory instead of a public issue.

## License

Released under the **MIT License**. See [`LICENSE`](./LICENSE) for details.

## Author

Built by **Kenechukwu Nzegwu Analiefo** in Port Harcourt, Nigeria.

[Portfolio](https://your-portfolio.com) · [GitHub](https://github.com/your-username) · [LinkedIn](https://linkedin.com/in/your-handle)

---

<div align="center">

If Relay helps you, drop a ⭐ on the repo.

<sub>Last reviewed: December 2026</sub>

</div>
