import { escapeHtml } from "@/lib/mail/escape";
import {
  emailShell,
  greeting,
  paragraph,
  button,
  blueRule,
  signoff,
} from "@/lib/mail/layout";

export function inviteEmail({ inviterName, workspaceName, acceptUrl, hasAccount, role }) {
  const cta = hasAccount ? "Open workspace" : "Accept invitation";
  const subtitle = hasAccount
    ? "Click below to open the workspace."
    : "Create your account to get started, it only takes a minute.";

  const inner = `
    ${greeting("Hi there,")}

    ${paragraph(
      `<strong>${escapeHtml(inviterName || "Someone")}</strong> invited you to join <strong>${escapeHtml(
        workspaceName
      )}</strong> on Relay.`
    )}

    ${role ? paragraph(`You&apos;ll join as <strong style="color:#0A0A0A;">${escapeHtml(role)}</strong>.`) : ""}

    ${paragraph(subtitle)}

    ${button(cta, acceptUrl)}

    ${blueRule()}

    <p style="margin:36px 0 0; font-size:13px; color:#6B6B6B; line-height:1.6;">
      This link expires in <strong style="color:#0A0A0A;">7 days</strong>.
    </p>

    <p style="margin:8px 0 0; font-size:13px; color:#9CA3AF; line-height:1.5;">
      If you weren&apos;t expecting this, you can safely ignore this email.
    </p>

    ${signoff()}
  `;

  return emailShell({ title: `You're invited to ${workspaceName}`, inner });
}
