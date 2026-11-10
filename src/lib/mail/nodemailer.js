import nodemailer from "nodemailer";

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

export async function send({ to, subject, html }) {
  await transporter.sendMail({
    from: `"Relay" <${process.env.SMTP_USER}>`,
    to,
    subject,
    html,
  });
}
