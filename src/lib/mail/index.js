export async function sendEmail({ to, subject, html }) {
  const provider = process.env.EMAIL_PROVIDER || "nodemailer";

  let adapter;
  if (provider === "resend") {
    adapter = await import("./resend");
  } else {
    adapter = await import("./nodemailer");
  }

  await adapter.send({ to, subject, html });
}
