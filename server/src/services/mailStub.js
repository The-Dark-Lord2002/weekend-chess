// Nodemailer stub — only used when SMTP is configured. Importing the real
// package lazily keeps `npm install` light for local development.
// When SMTP is enabled in production, add "nodemailer" to server/package.json
// dependencies and this stub will load it dynamically.

let nodemailer = null;
try {
  nodemailer = (await import('nodemailer')).default;
} catch {
  nodemailer = null;
}

export default nodemailer || {
  createTransport() {
    throw new Error('SMTP configured but "nodemailer" is not installed. Run: npm --prefix server install nodemailer');
  },
};
