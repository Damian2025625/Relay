import fs from "fs";
import path from "path";
import nodemailer from "nodemailer";

function getSmtpConfig() {
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  return {
    user,
    pass: pass ? pass.replace(/\s+/g, "") : "",
  };
}

function getLogoAttachment(html) {
  if (!html || !html.includes("cid:relay-logo")) return [];
  const logoPath = path.join(process.cwd(), "public", "images", "logo-full-white-vertical.png");
  if (!fs.existsSync(logoPath)) {
    console.warn("Relay email logo not found at", logoPath);
    return [];
  }
  return [
    {
      filename: "relay-logo.png",
      content: fs.readFileSync(logoPath),
      contentType: "image/png",
      contentDisposition: "inline",
      cid: "relay-logo",
    },
  ];
}

export async function send({ to, subject, html }) {
  const { user, pass } = getSmtpConfig();
  if (!user || !pass) {
    throw new Error("SMTP_USER and SMTP_PASS must be configured in .env");
  }

  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: { user, pass },
  });

  const attachments = getLogoAttachment(html);

  await transporter.sendMail({
    from: `"Relay" <${user}>`,
    to,
    subject,
    html,
    attachments,
  });
}

const nodemailerClient = { send };

export default nodemailerClient;
