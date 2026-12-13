// test_email.js - Test sending email with CID attachments
require('module').init();

const nodemailer = require('nodemailer');

// Configure SMTP just for this test
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: 'test.user@gmail.com',
    pass: 'test-pass'
  }
});

const mailOptions = {
  from: '"Relay" <test.user@gmail.com>',
  to: 'kanzegwu@gamil.com',
  subject: 'Test: Embedded Logos in Email',
  html: `
    <div style="max-width: 600px; margin: 0 auto; font-family: system-ui, sans-serif; padding: 20px;">
      <div style="text-align: center; padding: 20px 10px;">
        <img src="cid:relay-logo" alt="Relay" style="width: 150px; margin: 0 auto 20px; display: block;">
        <img src="cid:nextjs-badge" alt="Next.js" style="width: 200px; margin: 10px auto; display: block;">
        <img src="cid:react-badge" alt="React" style="width: 200px; margin: 10px auto; display: block;">
        <img src="cid:prisma-badge" alt="Prisma" style="width: 200px; margin: 10px auto; display: block;">
      </div>
      <div style="background: #f8f9fa; padding: 20px; border-radius: 8px; margin: 20px 0;">
        <h2>Test: Embedded Logos in Email</h2>
        <p>If you see the logos above (Relay, Next.js, React, Prisma), the CID attachment method is working correctly.</p>
        <p>This email was sent with Nodemailer, with logos embedded as CID attachments directly in the email.</p>
      </div>
      <div style="text-align: center; font-size: 12px; color: #666; padding: 20px;">
        <p>If you don't see the images above, <a href="https://relay.app">view this email in your browser</a>.</p>
      </div>
    </div>
  `,
  attachments: [
    {
      filename: 'relay-logo.png',
      cid: 'relay-logo',
      path: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAAABCAQAAAC1HAwCAAAAAC0lEQVQY02NgAAIAAAoTk1GPAAAAB9l0RVh0EwACv2AI4d3AAAAABJRU5ErkJggg=='
    },
    {
      filename: 'nextjs-badge.png',
      cid: 'nextjs-badge',
      path: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAAABCAQAAAC1HAwCAAAAAC0lEQVQY02NgAAIAAAoTk1GPAAAAB9l0RVh0EwACv2AI4d3AAAAABJRU5ErkJggg=='
    },
    {
      filename: 'react-badge.png',
      cid: 'react-badge',
      path: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAAABCAQAAAC1HAwCAAAAAC0lEQVQY02NgAAIAAAoTk1GPAAAAB9l0RVh0EwACv2AI4d3AAAAABJRU5ErkJggg=='
    },
    {
      filename: 'prisma-badge.png',
      cid: 'prisma-badge',
      path: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAAABCAQAAAC1HAwCAAAAAC0lEQVQY02NgAAIAAAoTk1GPAAAAB9l0RVh0EwACv2AI4d3AAAAABJRU5ErkJggg=='
    }
  ]
};

transporter.sendMail(mailOptions, (error, info) => {
  if (error) {
    console.error('❌ Error sending email:', error);
  } else {
    console.log('✅ Email sent successfully!');
    console.log('Message ID:', info.messageId);
    console.log('Sent to:', info.envelope.to);
  }
});
" 2>&1