import { Resend } from "resend";

const resend = new Resend(process.env.RESEND_API_KEY);

export async function send({ to, subject, html }) {
  await resend.emails.send({
    from: "Relay <onboarding@resend.dev>",
    to,
    subject,
    html,
  });
}
