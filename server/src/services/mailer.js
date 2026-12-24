// Optional transactional email (SMTP). Disabled unless SMTP_* env vars are
// set; when disabled, password-reset links are logged to the server console
// so the recovery flow still works in development.

import nodemailer from './mailStub.js';

export function createMailer({ enabled, host, port, user, pass, from, clientUrl }) {
  let transporter = null;
  if (enabled) {
    transporter = nodemailer.createTransport({ host, port, auth: { user, pass } });
  }
  return {
    enabled,
    clientUrl,
    async send({ to, subject, text }) {
      if (!transporter) {
        console.log(`[mailer:disabled] to=${to} subject="${subject}"`);
        return { skipped: true };
      }
      try {
        return await transporter.sendMail({ from, to, subject, text });
      } catch (err) {
        console.error('[mailer] send failed:', err.message);
        return { error: err.message };
      }
    },
  };
}
