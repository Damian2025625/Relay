import { escapeHtml } from "@/lib/mail/escape";
import {
  emailShell,
  greeting,
  paragraph,
  button,
  blueRule,
  signoff,
} from "@/lib/mail/layout";

export function resetPasswordEmail({ name, resetUrl }) {
  const inner = `
    ${greeting(`Hi ${escapeHtml(name || "there")},`)}

    ${paragraph(
      "We received a request to reset your password for your Relay account. Click the button below to choose a new password."
    )}

    ${button("Reset password", resetUrl)}

    ${blueRule()}

    <p style="margin:36px 0 0; font-size:13px; color:#6B6B6B; line-height:1.6;">
      This link is valid for <strong style="color:#0A0A0A;">1 hour</strong> and can only be used once.
    </p>

    <p style="margin:8px 0 0; font-size:13px; color:#9CA3AF; line-height:1.5;">
      If you did not request a password reset, you can safely ignore this email — your password will not change.
    </p>

    ${signoff()}
  `;

  return emailShell({ title: "Reset your Relay password", inner });
}

