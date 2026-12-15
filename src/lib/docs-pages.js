// Structured documentation pages for /docs.
// Each block is rendered natively with Relay design tokens (no raw HTML injection).

export const DOCS_PAGES = [
  {
    group: "Introduction",
    id: "intro",
    title: "Relay Docs",
    description:
      "Welcome to the Relay documentation. Learn how to plan, track, and ship work with your team.",
    blocks: [
      { type: "h2", id: "what", text: "What is Relay?" },
      {
        type: "p",
        parts: [
          "Relay is a real-time project management workspace for teams. You organize work on boards of tasks, and use chat, notes, forms, reports, sprints, and integrations alongside them.",
        ],
      },
      {
        type: "p",
        parts: [
          "Everything lives in one place, so your team stops jumping between tools. Updates show up for everyone as they happen, notes can become tasks, forms can feed your boards, and an AI assistant can answer questions about your work.",
        ],
      },
      {
        type: "p",
        parts: [
          "Whether you work alone or as part of a larger team, Relay helps you plan, track, and finish work. You can also bring existing work in from Trello, Jira, or a CSV file.",
        ],
      },

      { type: "h2", id: "how", text: "How to use the docs" },
      { type: "p", parts: ["The docs are organized into 3 sections:"] },
      {
        type: "ul",
        items: [
          [
            { link: "#quickstart", label: "Getting Started" },
            ": Step-by-step tutorials to help you set up your workspace and learn the core features.",
          ],
          [
            { link: "#views", label: "Guides" },
            ": Help for specific jobs, such as saving filters, running sprints, or collecting requests with a form.",
          ],
          [
            { link: "#shortcuts", label: "Reference" },
            ": Short, exact details such as roles, shortcuts, limits, and account settings, plus troubleshooting.",
          ],
        ],
      },
      {
        type: "p",
        parts: [
          "Use the sidebar to navigate through the sections, or press ",
          { kbd: "Ctrl+K" },
          " (or ",
          { kbd: "Cmd+K" },
          ") to quickly find a page.",
        ],
      },

      { type: "h2", id: "workspaces", text: "Workspaces and projects" },
      { type: "p", parts: ["Relay organizes work on two levels:"] },
      {
        type: "ul",
        items: [
          [
            { b: "Workspace:" },
            " your team's home. It holds your members, projects, notes, forms, chat, and reports. You can belong to several workspaces.",
          ],
          [
            { b: "Project:" },
            " a board of columns and tasks inside a workspace. Most day-to-day work happens here.",
          ],
        ],
      },
      {
        type: "p",
        parts: [
          "Workspace settings live under ",
          { b: "Settings → Workspace" },
          ". Settings for a single project live under ",
          { b: "Settings → Board" },
          ".",
        ],
      },

      { type: "h2", id: "access", text: "Roles and access" },
      {
        type: "p",
        parts: [
          "Every member has one of four roles, and each role controls what they can change:",
        ],
      },
      {
        type: "ul",
        items: [
          [{ b: "Owner:" }, " can do everything, including deleting the workspace."],
          [{ b: "Admin:" }, " can manage everything except deleting the workspace."],
          [{ b: "Editor:" }, " can create and modify work."],
          [{ b: "Viewer:" }, " can only read."],
        ],
      },
      {
        type: "p",
        parts: [
          "If something does not work for you, check your role first. See ",
          { link: "#team", label: "Members and roles" },
          " for the full permissions table.",
        ],
      },

      { type: "h2", id: "prereq", text: "Before you begin" },
      {
        type: "p",
        parts: [
          "You do not need any technical knowledge to use Relay. Before getting started, it helps to have:",
        ],
      },
      {
        type: "ul",
        items: [
          [
            "An email address you can verify, or a GitHub or Google account for single sign-on",
          ],
          [
            "A rough idea of the stages your work moves through, such as To do, In progress, and Done",
          ],
          ["The email addresses of the teammates you want to invite"],
          [
            "Any existing work you want to bring over, exported from Trello or Jira, or saved as a CSV file",
          ],
        ],
      },

      { type: "h2", id: "display", text: "Keyboard and display options" },
      {
        type: "p",
        parts: [
          "Relay is built to be fast without a mouse. Press ",
          { kbd: "Ctrl+K" },
          " or ",
          { kbd: "Cmd+K" },
          " for the command palette, and ",
          { kbd: "?" },
          " for the full list of shortcuts. You can switch between dark and light theme from the top bar, and use Focus mode to hide everything except the board you are working on. See ",
          { link: "#shortcuts", label: "Keyboard shortcuts" },
          ".",
        ],
      },

      { type: "h2", id: "gethelp", text: "Get help" },
      {
        type: "ul",
        items: [
          [
            "Press ",
            { kbd: "Ctrl+J" },
            " or ",
            { kbd: "Cmd+J" },
            " to ask the ",
            { link: "#ai", label: "AI assistant" },
            " about your own boards and tasks.",
          ],
          [
            "Check ",
            { link: "#help", label: "Troubleshooting" },
            " for quick fixes to common problems.",
          ],
          [
            "Email ",
            { link: "mailto:kanzegwu@gmail.com", label: "kanzegwu@gmail.com" },
            " and describe what you expected to happen.",
          ],
        ],
      },

      { type: "h2", id: "nextsteps", text: "Next steps" },
      {
        type: "cards",
        items: [
          {
            href: "#quickstart",
            title: "Quickstart",
            desc: "Learn how to set up your workspace and plan work on a board in five minutes.",
          },
          {
            href: "#projects",
            title: "Projects and boards",
            desc: "Set up columns, labels, custom fields, and imports.",
          },
        ],
      },
    ],
  },

  {
    group: "Getting Started",
    id: "quickstart",
    title: "Quickstart",
    description: "Go from sign up to a working board in five minutes.",
    blocks: [
      { type: "h2", id: "build", text: "What you will set up" },
      {
        type: "p",
        parts: [
          "By the end of this page you will have a workspace with a project, a few tasks, and at least one teammate invited.",
        ],
      },
      { type: "h2", id: "steps", text: "Set up in five minutes" },
      {
        type: "steps",
        items: [
          [
            { b: "Create your account." },
            " Sign up with email, GitHub, or Google, then verify your email.",
          ],
          [
            { b: "Create a project." },
            " Click ",
            { b: "New project" },
            " on the Dashboard. Import from Trello, Jira, or CSV, or describe the project in plain words and let AI draft the columns.",
          ],
          [
            { b: "Add tasks." },
            " Add a task to a column and set its priority, assignee, and due date.",
          ],
          [
            { b: "Invite your team." },
            " Open ",
            { b: "Teams" },
            " (or ",
            { b: "Settings → Workspace" },
            ") and invite people by email or invite link.",
          ],
          [
            { b: "Move work forward." },
            " Drag tasks across columns until they land in your Done column.",
          ],
        ],
      },
      {
        type: "note",
        variant: "ok",
        title: "Tip",
        parts: [
          "Press ",
          { kbd: "Ctrl+K" },
          " anywhere inside Relay to jump to a page, board, or task.",
        ],
      },
      { type: "h2", id: "check", text: "Check your setup" },
      {
        type: "ul",
        items: [
          ["Your board shows columns from left to right, with one marked as done."],
          ["Tasks assigned to you appear automatically in ", { b: "My Tasks" }, "."],
          ["Invited teammates appear under ", { b: "Teams" }, "."],
        ],
      },
      { type: "h2", id: "next", text: "Next steps" },
      {
        type: "cards",
        items: [
          {
            href: "#projects",
            title: "Projects and boards",
            desc: "Columns, labels, custom fields, and import.",
          },
          {
            href: "#tasks",
            title: "Tasks",
            desc: "Everything inside a task.",
          },
          {
            href: "#team",
            title: "Members and roles",
            desc: "Decide who can do what.",
          },
        ],
      },
    ],
  },

  {
    group: "Getting Started",
    id: "projects",
    title: "Projects and boards",
    description: "Columns, labels, custom fields, import, and export.",
    blocks: [
      { type: "h2", id: "about", text: "What is a project?" },
      {
        type: "p",
        parts: [
          "A project is a board inside your workspace. It holds columns, and columns hold tasks. Most teams create one project per team, client, or product.",
        ],
      },
      { type: "h2", id: "create", text: "Create a project" },
      {
        type: "p",
        parts: [
          "Click ",
          { b: "New project" },
          " on the Dashboard. Start blank, import from Trello, Jira, or CSV, or describe your project and let AI generate the board structure.",
        ],
      },
      { type: "h2", id: "setup", text: "Set up your board" },
      {
        type: "p",
        parts: [
          "Open ",
          { b: "Settings → Board" },
          " to manage columns, labels, custom fields, and the board document. Mark one column as the ",
          { b: "done" },
          " type so finished work is counted correctly in Reports.",
        ],
      },
      { type: "h2", id: "manage", text: "Duplicate and export" },
      {
        type: "p",
        parts: [
          "A board can be duplicated, or exported as CSV or JSON, from its menu. Duplicate a board when you run the same process again, such as a new client or release.",
        ],
      },
      { type: "h2", id: "labels", text: "Labels and custom fields" },
      {
        type: "p",
        parts: [
          "Use ",
          { b: "labels" },
          " to group tasks by theme, such as Bug or Design. Use ",
          { b: "custom fields" },
          " for details your team always tracks, then filter by them later.",
        ],
      },
      { type: "h2", id: "nx", text: "Next steps" },
      {
        type: "cards",
        items: [
          { href: "#tasks", title: "Tasks", desc: "Add and manage work on your board." },
          { href: "#views", title: "Saved views", desc: "Keep the filters you use daily." },
        ],
      },
    ],
  },

  {
    group: "Getting Started",
    id: "tasks",
    title: "Tasks",
    description: "What a task holds and how to work on many at once.",
    blocks: [
      { type: "h2", id: "about", text: "About tasks" },
      {
        type: "p",
        parts: [
          "A task is one piece of work. It lives in a column on a board, moves right as it progresses, and can be assigned to a teammate.",
        ],
      },
      { type: "h2", id: "new", text: "Create a task" },
      {
        type: "steps",
        items: [
          ["Open a project and add a task to a column."],
          ["Give it a clear title that starts with a verb, such as “Draft pricing page”."],
          ["Set the assignee, priority, and due date, then add a description for context."],
        ],
      },
      { type: "h2", id: "prio", text: "Choose a priority" },
      {
        type: "table",
        headers: ["Priority", "Use it for"],
        rows: [
          ["Urgent", "Blocking work that needs attention today"],
          ["High", "Important work for this cycle"],
          ["Medium", "Normal planned work"],
          ["Low", "Nice to have, no pressure"],
          ["None", "Not triaged yet"],
        ],
      },
      { type: "h2", id: "modal", text: "Inside the task" },
      {
        type: "ul",
        items: [
          ["Subtasks and interactive Markdown checklists"],
          ["Comments with emoji reactions"],
          ["File attachments and custom fields"],
          ["Dependencies and repeat schedules"],
          ["Live timer and manual time entries"],
          ["Follow, duplicate, or move to another board or column"],
        ],
      },
      { type: "h2", id: "bulk", text: "Work on many tasks" },
      {
        type: "p",
        parts: [
          "Select several tasks to update them together in bulk. Tasks assigned to you also collect in ",
          { b: "My Tasks" },
          ", so you always have one list of what is yours.",
        ],
      },
      { type: "h2", id: "nx", text: "Next steps" },
      {
        type: "cards",
        items: [
          { href: "#sprints", title: "Sprints and time", desc: "Plan cycles and track time on tasks." },
          { href: "#views", title: "Saved views", desc: "Find the tasks that matter fast." },
        ],
      },
    ],
  },

  {
    group: "Getting Started",
    id: "team",
    title: "Members and roles",
    description: "Invite people and decide what they can do.",
    blocks: [
      { type: "h2", id: "before", text: "Before you begin" },
      {
        type: "p",
        parts: [
          "Only Owners and Admins can manage members. Decide the role each person needs before you invite them.",
        ],
      },
      { type: "h2", id: "invite", text: "Invite people" },
      {
        type: "steps",
        items: [
          ["Open ", { b: "Teams" }, " in the sidebar and click Invite."],
          ["Enter email addresses, or copy the invite link to send yourself."],
          ["Your teammate opens the invite, signs up or logs in, and joins the workspace."],
        ],
      },
      { type: "h2", id: "matrix", text: "Who can do what" },
      {
        type: "table",
        headers: ["Action", "Owner", "Admin", "Editor", "Viewer"],
        rows: [
          ["View boards, chat, and notes", "Yes", "Yes", "Yes", "Yes"],
          ["Create and edit tasks", "Yes", "Yes", "Yes", "No"],
          ["Manage members and settings", "Yes", "Yes", "No", "No"],
          ["Delete the workspace", "Yes", "No", "No", "No"],
        ],
      },
      {
        type: "note",
        title: "Tip",
        parts: [
          "Give most teammates Editor. Keep Admin for the few people who manage the workspace, and use Viewer for clients or stakeholders who only need to watch progress.",
        ],
      },
      { type: "h2", id: "nx", text: "Next steps" },
      {
        type: "cards",
        items: [
          { href: "#projects", title: "Projects and boards", desc: "Set up the work your team will share." },
          { href: "#account", title: "Account and security", desc: "Manage your own sign in and data." },
        ],
      },
    ],
  },

  {
    group: "Guides",
    id: "views",
    title: "Saved views and filters",
    description: "Keep the filters you use every day.",
    blocks: [
      { type: "h2", id: "filter", text: "Filter a board" },
      {
        type: "p",
        parts: [
          "Use ",
          { b: "Filter" },
          " in the board toolbar to narrow by label, assignee, due date range, column, priority, or sprint.",
        ],
      },
      { type: "h2", id: "save", text: "Save a view" },
      {
        type: "steps",
        items: [
          ["Turn on at least one filter."],
          ["Open ", { b: "Views" }, " (the bookmark icon next to Filter) and choose ", { b: "Save current filters" }, "."],
          ["Type a name and press ", { kbd: "Enter" }, "."],
        ],
      },
      {
        type: "p",
        parts: [
          "A view stores your filters plus the sort field and direction. Click its name to apply it, or hover and remove it when no longer needed.",
        ],
      },
      {
        type: "note",
        title: "Good to know",
        parts: [
          "Saved views are private to you and belong to one board. A view can only be saved while a filter is active.",
        ],
      },
      { type: "h2", id: "ex", text: "Useful views to create" },
      {
        type: "ul",
        items: [
          [{ b: "My urgent work:" }, " filter by your name and Urgent priority."],
          [{ b: "Due this week:" }, " filter by a due date range."],
          [{ b: "Current sprint:" }, " filter by the active sprint."],
        ],
      },
      { type: "h2", id: "nx", text: "Next steps" },
      {
        type: "cards",
        items: [
          { href: "#sprints", title: "Sprints and time", desc: "Group work into cycles." },
          { href: "#limits", title: "Limits", desc: "Known limitations of views." },
        ],
      },
    ],
  },

  {
    group: "Guides",
    id: "sprints",
    title: "Sprints, time, and reports",
    description: "Plan cycles, track time, and see the totals.",
    blocks: [
      { type: "h2", id: "about", text: "How sprints work" },
      {
        type: "p",
        parts: [
          "A sprint is a fixed cycle of work. You put tasks into it, estimate them, work through them, and review the results in Reports.",
        ],
      },
      { type: "h2", id: "sprint", text: "Create and manage a sprint" },
      {
        type: "p",
        parts: [
          "Open ",
          { b: "Manage sprints" },
          " from the sprint selector in the board toolbar to create a sprint, set start and end dates, start or complete cycles, and assign tasks.",
        ],
      },
      { type: "h2", id: "time", text: "Track time" },
      {
        type: "p",
        parts: [
          "Give a task an estimate. Inside the task modal, start the live timer while you work or log manual time entries.",
        ],
      },
      { type: "h2", id: "reports", text: "Reports" },
      {
        type: "p",
        parts: [
          "Open ",
          { b: "Reports" },
          " in the sidebar for a summary of completion rates, priority breakdown, overdue tasks, and tracked time across the workspace.",
        ],
      },
      { type: "h2", id: "nx", text: "Next steps" },
      {
        type: "cards",
        items: [
          { href: "#views", title: "Saved views", desc: "Save a view for each sprint." },
          { href: "#tasks", title: "Tasks", desc: "Estimates and time tracking on tasks." },
        ],
      },
    ],
  },

  {
    group: "Guides",
    id: "notes",
    title: "Notes",
    description: "Write, format, and turn notes into tasks.",
    blocks: [
      { type: "h2", id: "about", text: "What are Notes?" },
      {
        type: "p",
        parts: [
          "Notes are rich documents for your team, written inside Relay so they stay next to your tasks. No code or Markdown syntax is required.",
        ],
      },
      { type: "h2", id: "write", text: "Write a note" },
      {
        type: "p",
        parts: [
          "Open ",
          { b: "Notes" },
          " for meeting notes, specs, and quick drafts. Notes autosave as you type and can be reordered. You can also open a shared Notes & Scratchpad on any board.",
        ],
      },
      { type: "h2", id: "tools", text: "Formatting" },
      {
        type: "ul",
        items: [
          ["Start from a built-in template"],
          ["Type ", { code: "/" }, " to insert headings, lists, checklists, or tables"],
          ["Use callouts (note, important, warning, critical) for emphasis"],
        ],
      },
      { type: "h2", id: "act", text: "Turn a note into action" },
      {
        type: "p",
        parts: [
          "Use ",
          { b: "Convert to Task" },
          " to turn a note directly into a task card. Export any note as .doc, HTML, Markdown, or plain text, or print it.",
        ],
      },
      { type: "h2", id: "nx", text: "Next steps" },
      {
        type: "cards",
        items: [
          { href: "#tasks", title: "Tasks", desc: "See what a converted note becomes." },
          { href: "#forms", title: "Forms", desc: "Collect input from outside your team." },
        ],
      },
    ],
  },

  {
    group: "Guides",
    id: "forms",
    title: "Forms",
    description: "Collect requests from anyone and turn them into tasks.",
    blocks: [
      { type: "h2", id: "about", text: "What are Forms?" },
      {
        type: "p",
        parts: [
          "A form is a public page where anyone can send you a request. It is useful for bug reports, client requests, and intake workflows.",
        ],
      },
      { type: "h2", id: "build", text: "Create a form" },
      {
        type: "p",
        parts: [
          "Open ",
          { b: "Forms" },
          ", build your questions, connect a destination board, and share the public link. People can submit without a Relay account.",
        ],
      },
      { type: "h2", id: "tasks", text: "What happens to submissions" },
      {
        type: "p",
        parts: [
          "Each submission automatically creates a task on the board you chose, ready to assign and prioritize.",
        ],
      },
      {
        type: "note",
        title: "Limit",
        parts: ["File upload questions accept up to 5 files per question, 10 MB each."],
      },
      { type: "h2", id: "nx", text: "Next steps" },
      {
        type: "cards",
        items: [
          { href: "#tasks", title: "Tasks", desc: "Work on the tasks your forms create." },
          { href: "#chat", title: "Chat and Inbox", desc: "Discuss submissions with your team." },
        ],
      },
    ],
  },

  {
    group: "Guides",
    id: "chat",
    title: "Chat and Inbox",
    description: "Talk to your team in real time and stay on top of updates.",
    blocks: [
      { type: "h2", id: "about", text: "Team Chat" },
      {
        type: "p",
        parts: [
          "Open ",
          { b: "Chat" },
          " in the sidebar to message your workspace in ",
          { b: "#general" },
          " or start private 1-on-1 direct messages with any teammate.",
        ],
      },
      {
        type: "p",
        parts: [
          "You can attach files up to 10 MB (with inline image previews) and link tasks from your workspace boards directly inside messages.",
        ],
      },
      { type: "h2", id: "inbox", text: "Inbox and notifications" },
      {
        type: "p",
        parts: [
          "Direct messages, task mentions, and updates land in your ",
          { b: "Inbox" },
          ". Choose which events notify you in ",
          { b: "Settings → Notifications" },
          ".",
        ],
      },
      { type: "h2", id: "nx", text: "Next steps" },
      {
        type: "cards",
        items: [
          { href: "#tasks", title: "Tasks", desc: "Follow tasks to get their updates." },
          { href: "#account", title: "Account and security", desc: "Control your notification preferences." },
        ],
      },
    ],
  },

  {
    group: "Guides",
    id: "ai",
    title: "AI assistant",
    description: "Ask questions about your work and break tasks down.",
    blocks: [
      { type: "h2", id: "ask", text: "Ask AI" },
      {
        type: "p",
        parts: [
          "Press ",
          { kbd: "Ctrl+J" },
          " (or ",
          { kbd: "Cmd+J" },
          ") to chat with an assistant that can see your current workspace, board, columns, tasks, priorities, and due dates.",
        ],
      },
      { type: "h2", id: "more", text: "More AI tools" },
      {
        type: "ul",
        items: [
          [{ b: "Task breakdown:" }, " splits a task into subtasks from inside the task modal."],
          [{ b: "New project:" }, " drafts a board of columns and starter tasks from a plain description."],
        ],
      },
      {
        type: "note",
        title: "What it can see",
        parts: [
          "The assistant reads up to 60 tasks on your active board and 15 of your assigned tasks. It cannot see other workspaces.",
        ],
      },
      { type: "h2", id: "try", text: "Things to ask" },
      {
        type: "ul",
        items: [
          ["“Which tasks are overdue on this board?”"],
          ["“What should I work on first today?”"],
          ["“How do I save a filter?”"],
        ],
      },
      { type: "h2", id: "nx", text: "Next steps" },
      {
        type: "cards",
        items: [
          { href: "#shortcuts", title: "Keyboard shortcuts", desc: "Open the assistant faster." },
          { href: "#help", title: "Troubleshooting", desc: "Fix common AI problems." },
        ],
      },
    ],
  },

  {
    group: "Guides",
    id: "integrations",
    title: "Integrations",
    description: "Connect Slack, Teams, GitHub, Google Calendar, and Linear.",
    blocks: [
      { type: "h2", id: "about", text: "About integrations" },
      {
        type: "p",
        parts: [
          "Integrations keep Relay in sync with the tools your team already uses, so nobody copies work by hand.",
        ],
      },
      { type: "h2", id: "connect", text: "Connect a tool" },
      {
        type: "p",
        parts: ["Open ", { b: "Settings → Integrations" }, " (or ", { b: "Settings → Workspace" }, " for GitHub & Linear):"],
      },
      {
        type: "ul",
        items: [
          [{ b: "Slack & Teams:" }, " connect Slack in one click via OAuth (or paste a Slack / Microsoft Teams webhook URL) to post task assignments, comments, mentions, and reminders to a channel."],
          [{ b: "GitHub:" }, " connect via OAuth, link repositories, and sync issues automatically into a dedicated GitHub Inbox column."],
          [{ b: "Linear:" }, " connect via OAuth and sync issues two-way with a dedicated Linear Inbox column."],
          [{ b: "Google Calendar:" }, " two-way sync for task due dates."],
        ],
      },
      { type: "h2", id: "signin", text: "Sign in with GitHub or Google" },
      {
        type: "p",
        parts: [
          "The login and signup pages support GitHub and Google sign-in, automatically linking or creating your Relay account and importing your profile avatar.",
        ],
      },
      { type: "h2", id: "nx", text: "Next steps" },
      {
        type: "cards",
        items: [
          { href: "#tasks", title: "Tasks", desc: "Work on imported issues." },
          { href: "#team", title: "Members and roles", desc: "Check who can manage settings." },
        ],
      },
    ],
  },

  {
    group: "Reference",
    id: "shortcuts",
    title: "Keyboard shortcuts",
    description: "The fastest ways around Relay.",
    blocks: [
      {
        type: "p",
        parts: [
          "Shortcuts help you move through Relay without leaving the keyboard. Press ",
          { kbd: "?" },
          " anywhere in the dashboard to open the full shortcut list.",
        ],
      },
      { type: "h2", id: "list", text: "Global shortcuts" },
      {
        type: "table",
        headers: ["Shortcut", "Action"],
        rows: [
          ["Ctrl/Cmd + K", "Command palette: jump to pages, boards, and tasks"],
          ["Ctrl/Cmd + J", "Open the AI assistant"],
          ["?", "Show the full keyboard shortcut modal"],
        ],
      },
      { type: "h2", id: "nav", text: "Sidebar pages" },
      {
        type: "p",
        parts: [
          "Dashboard, My Tasks, Reports, Forms, Notes, Chat, Teams, Inbox, and Settings.",
        ],
      },
      { type: "h2", id: "nx", text: "Next steps" },
      {
        type: "cards",
        items: [
          { href: "#quickstart", title: "Quickstart", desc: "Set up your workspace." },
          { href: "#ai", title: "AI assistant", desc: "Ask questions about your work." },
        ],
      },
    ],
  },

  {
    group: "Reference",
    id: "limits",
    title: "Limits",
    description: "File sizes and known limitations.",
    blocks: [
      {
        type: "p",
        parts: [
          "These are the limits you may run into when using Relay. Plan around them for large files and big boards.",
        ],
      },
      { type: "h2", id: "files", text: "File limits" },
      {
        type: "table",
        headers: ["Item", "Limit"],
        rows: [
          ["Task attachments", "10 MB each"],
          ["Chat attachments", "10 MB each"],
          ["Form file answers", "5 files per question, 10 MB each"],
        ],
      },
      { type: "h2", id: "known", text: "Known limitations" },
      {
        type: "ul",
        items: [
          ["Saved views require an active filter and are scoped per board."],
          ["The AI assistant reads up to 60 tasks on the active board and 15 assigned tasks."],
        ],
      },
      { type: "h2", id: "nx", text: "Next steps" },
      {
        type: "cards",
        items: [
          { href: "#help", title: "Troubleshooting", desc: "Fix upload and view problems." },
          { href: "#ai", title: "AI assistant", desc: "Learn what it can read." },
        ],
      },
    ],
  },

  {
    group: "Reference",
    id: "account",
    title: "Account and security",
    description: "Password, sessions, your data, and appearance.",
    blocks: [
      { type: "h2", id: "acct", text: "Your account" },
      {
        type: "p",
        parts: [
          "In ",
          { b: "Settings → Account" },
          ", you can update your name, email, and avatar, change your password, review active sessions, export your data as JSON, or delete your account.",
        ],
      },
      { type: "h2", id: "look", text: "Appearance" },
      {
        type: "p",
        parts: [
          "Switch between dark and light theme from the top bar. Focus mode hides the sidebar so you can concentrate on your board.",
        ],
      },
      { type: "h2", id: "nx", text: "Next steps" },
      {
        type: "cards",
        items: [
          { href: "#team", title: "Members and roles", desc: "Manage who has access." },
          { href: "#help", title: "Troubleshooting", desc: "Fix sign in problems." },
        ],
      },
    ],
  },

  {
    group: "Reference",
    id: "help",
    title: "Troubleshooting",
    description: "Quick fixes for the most common problems.",
    blocks: [
      {
        type: "p",
        parts: [
          "Find your problem below. Each answer explains what is likely wrong and how to fix it.",
        ],
      },
      { type: "h2", id: "t1", text: "I cannot edit a board or task" },
      {
        type: "p",
        parts: [
          "You are likely a Viewer. Ask an Owner or Admin to change your role in ",
          { b: "Teams" },
          ".",
        ],
      },
      { type: "h2", id: "t2", text: "I cannot save a view" },
      {
        type: "p",
        parts: [
          "A view can only be saved while at least one filter is active. Turn on a filter, then choose ",
          { b: "Save current filters" },
          ".",
        ],
      },
      { type: "h2", id: "t3", text: "An attachment will not upload" },
      {
        type: "p",
        parts: [
          "Task and chat attachments are limited to 10 MB each. Form file answers allow 5 files per question, 10 MB each.",
        ],
      },
      { type: "h2", id: "t4", text: "An invite link does not work" },
      {
        type: "p",
        parts: [
          "Ask an Owner or Admin to send a fresh invite by email or generate a new invite link.",
        ],
      },
      {
        type: "note",
        variant: "ok",
        title: "Still stuck?",
        parts: [
          "Email ",
          { link: "mailto:kanzegwu@gmail.com", label: "kanzegwu@gmail.com" },
          " and describe what you expected to happen.",
        ],
      },
    ],
  },
];

function partsToText(parts) {
  if (!Array.isArray(parts)) return "";
  return parts
    .map((p) => {
      if (typeof p === "string") return p;
      return p.b || p.kbd || p.code || p.label || "";
    })
    .join("");
}

export function pageToPlainText(page) {
  const chunks = [page.title, page.description];
  for (const b of page.blocks || []) {
    if (b.text) chunks.push(b.text);
    if (b.parts) chunks.push(partsToText(b.parts));
    if (b.items && Array.isArray(b.items)) {
      for (const item of b.items) {
        if (Array.isArray(item)) chunks.push(partsToText(item));
        else if (item?.title) chunks.push(`${item.title} ${item.desc || ""}`);
      }
    }
    if (b.rows) {
      for (const r of b.rows) chunks.push(r.join(" "));
    }
    if (b.title) chunks.push(b.title);
  }
  return chunks.join(" ");
}
