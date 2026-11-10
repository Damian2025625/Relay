/* Outgoing webhook support for Slack and Microsoft Teams.

   Slack incoming webhooks accept { text, blocks }.
   Teams (Power Automate workflow) webhooks expect a MessageCard / AdaptiveCard
   payload, so we switch the shape based on the URL. */

/* Identify the provider from the webhook URL. */
export function detectProvider(webhookUrl) {
  if (!webhookUrl) return null;
  const u = String(webhookUrl).toLowerCase();
  if (u.includes("office.com") || u.includes("office365.com") || u.includes("logic.azure.com")) {
    return "teams";
  }
  if (u.includes("hooks.slack.com") || u.includes("slack.com")) return "slack";
  return "slack";
}

export const WEBHOOK_EVENTS = [
  { key: "assigned", label: "Task assigned to me", desc: "Post when someone assigns a task to a workspace member." },
  { key: "comment", label: "New comment", desc: "Post when someone comments on a task." },
  { key: "mention", label: "Mention", desc: "Post when a member is @mentioned." },
  { key: "approval_requested", label: "Approval requested", desc: "Post when a task needs approval." },
];

export const WEBHOOK_EVENT_KEYS = WEBHOOK_EVENTS.map((e) => e.key);

const HEADINGS = {
  assigned: "Task assigned",
  comment: "New comment",
  mention: "You were mentioned",
  approval_requested: "Approval requested",
};

/* Build the message body shared by both providers. */
export function buildWebhookMessage({ type, taskTitle, actorName, taskUrl, boardName }) {
  const heading = HEADINGS[type] || "Relay update";
  const who = actorName ? `${actorName}` : "Someone";
  let body;
  if (type === "assigned") body = `${who} assigned you a task: ${taskTitle}`;
  else if (type === "comment") body = `${who} commented on ${taskTitle}`;
  else if (type === "mention") body = `${who} mentioned you on ${taskTitle}`;
  else if (type === "approval_requested") body = `${who} requested approval for ${taskTitle}`;
  else body = `${who} updated ${taskTitle}`;

  const context = [boardName, taskUrl].filter(Boolean).join(" | ");
  return { heading, body, context, taskTitle, taskUrl };
}

export function buildSlackPayload(msg) {
  const blocks = [
    {
      type: "section",
      text: { type: "mrkdwn", text: `*${msg.heading}*` },
    },
    {
      type: "section",
      text: { type: "mrkdwn", text: msg.body },
    },
  ];
  if (msg.taskUrl) {
    blocks.push({
      type: "actions",
      elements: [
        {
          type: "button",
          text: { type: "plain_text", text: "Open in Relay" },
          url: msg.taskUrl,
        },
      ],
    });
  }
  return {
    text: `${msg.heading}: ${msg.body}`,
    blocks,
  };
}

export function buildTeamsPayload(msg) {
  const body = [
    {
      type: "TextBlock",
      size: "Medium",
      weight: "Bolder",
      text: msg.heading,
      wrap: true,
    },
    {
      type: "TextBlock",
      text: msg.body,
      wrap: true,
    },
  ];
  if (msg.context) {
    body.push({
      type: "TextBlock",
      size: "Small",
      isSubtle: true,
      spacing: "Small",
      text: msg.context,
      wrap: true,
    });
  }

  return {
    type: "message",
    attachments: [
      {
        contentType: "application/vnd.microsoft.card.adaptive",
        contentUrl: null,
        content: {
          $schema: "http://adaptivecards.io/schemas/adaptive-card.json",
          type: "AdaptiveCard",
          version: "1.4",
          body,
          actions: msg.taskUrl
            ? [
                {
                  type: "Action.OpenUrl",
                  title: "Open in Relay",
                  url: msg.taskUrl,
                },
              ]
            : [],
        },
      },
    ],
  };
}

export function buildWebhookPayload(provider, msg) {
  return provider === "teams" ? buildTeamsPayload(msg) : buildSlackPayload(msg);
}

/* POST to an incoming webhook. Never throws, returns { ok, status, error }. */
export async function sendWebhook(webhookUrl, provider, msg) {
  if (!webhookUrl) return { ok: false, error: "No webhook URL configured." };

  const payload = buildWebhookPayload(provider, msg);
  try {
    const res = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(10_000),
    });

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      return { ok: false, status: res.status, error: text || `Webhook returned ${res.status}` };
    }
    return { ok: true, status: res.status };
  } catch (error) {
    return { ok: false, error: error?.message || "Could not reach the webhook." };
  }
}

/* Validate a webhook by posting a short test message. */
export async function testWebhook(webhookUrl) {
  const provider = detectProvider(webhookUrl);
  const msg = {
    heading: "Relay is connected",
    body: "Test notification from Relay. You will see task updates here.",
    context: null,
    taskTitle: null,
    taskUrl: null,
  };
  return sendWebhook(webhookUrl, provider, msg);
}
