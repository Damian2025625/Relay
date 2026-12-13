// test_send2.js - Test sending email with CID attachments using user's SMTP
const { testSend } = require('./src/lib/mail/nodemailer.js');

testSend({ to: 'kanzegwu@gamil.com' }).then(result => {
  console.log('Test result:', result);
}).catch(err => {
  console.error('Test error:', err);
});