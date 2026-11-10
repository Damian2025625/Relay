import { escapeHtml } from "@/lib/mail/escape";
import { emailShell, greeting, paragraph, button, blueRule, signoff } from "@/lib/mail/layout";

const EVENT_COPY = {
  assigned: { title: "A task was assigned to you", body: "Someone assigned you a new task." },
  mention: { title: "You were mentioned", body: "Someone mentioned you in a task." },
  comment: { title: "New comment on your task", body: "Someone commented on a task you follow." },
  approval_requested: { title: "Approval requested", body: "Someone asked you to approve a task." },
  approval_decided: { title: "Approval decided", body: "An approval request was decided." },
  unblocked: { title: "A task is unblocked", body: "A task you depend on was completed." },
  invited: { title: "Workspace invite", body: "You were invited to a workspace." },
  role_changed: { title: "Your role changed", body: "Your workspace role was updated." },
  form_submission: { title: "New form submission", body: "Someone submitted a form on your board." },
};

export function notificationEmail({ type, taskTitle, actorName, taskUrl, data }) {
  const copy =
    EVENT_COPY[type] || { title: "New notification", body: "There is an update waiting for you." };

  const inner = `
    ${greeting("Hi there,")}

    ${paragraph(escapeHtml(copy.body))}

    ${
      actorName
        ? paragraph(`<strong>${escapeHtml(actorName)}</strong> is letting you know.`)
        : ""
    }

    ${
      taskTitle
        ? `<div style="margin-top:32px;">
             <div style="font-size:11px; font-weight:600; color:#9CA3AF; text-transform:uppercase; letter-spacing:0.6px; margin-bottom:8px;">Task</div>
             <div style="border:1px solid #E5E7EB; border-radius:10px; padding:14px 16px; background-color:#ffffff;">
               <div style="font-size:14px; font-weight:600; color:#0A0A0A; line-height:1.4;">${escapeHtml(taskTitle)}</div>
             </div>
           </div>`
        : ""
    }

    ${taskUrl ? button("Open in Relay", taskUrl) : blueRule()}

    <p style="margin:8px 0 0; font-size:13px; color:#9CA3AF; line-height:1.5;">
      You are receiving this because email notifications are enabled for this event.
    </p>

    ${signoff()}
  `;

  return emailShell({ title: copy.title, inner });
}
