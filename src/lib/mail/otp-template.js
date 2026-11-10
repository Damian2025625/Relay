import { emailShell, greeting, paragraph, signoff } from "@/lib/mail/layout";

export function otpEmail({ name, code }) {
  const inner = `
    ${greeting(`Hi ${name || "there"},`)}

    ${paragraph(
      "Use the code below to verify your email address and activate your Relay account."
    )}

    <div style="margin-top:48px;">
      <p style="margin:0; font-size:52px; font-weight:700; color:#0A0A0A; letter-spacing:14px; font-family:'Courier New', Courier, monospace; line-height:1;">
        ${escapeCode(code)}
      </p>
      <div style="width:200px; height:4px; background-color:#2563EB; margin-top:10px; border-radius:2px;"></div>
    </div>

    <p style="margin:60px 0 0; font-size:13px; color:#6B6B6B; line-height:1.6;">
      This code expires in <strong style="color:#0A0A0A;">10 minutes</strong>.
    </p>

    ${signoff()}
  `;

  return emailShell({ title: "Verify your email", inner });
}

// The code is digits, but validate rather than assume: it is still user input.
function escapeCode(code) {
  return String(code ?? "").replace(/[^\d]/g, "");
}
