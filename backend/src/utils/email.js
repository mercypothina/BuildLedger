const nodemailer = require("nodemailer");

async function sendVerificationCode(email, otp) {
  const required = ["SMTP_HOST", "SMTP_USER", "SMTP_PASS"];
  const missing = required.filter((key) => !process.env[key]);
  if (missing.length) {
    throw new Error(`Email configuration missing: ${missing.join(", ")}`);
  }

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: String(process.env.SMTP_SECURE).toLowerCase() === "true",
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
  });

  await transporter.sendMail({
    from: process.env.EMAIL_FROM || process.env.SMTP_USER,
    to: email,
    subject: "Your BuildLedger verification code",
    text: `Your BuildLedger verification code is ${otp}. It expires soon. If you did not request this, ignore this email.`,
    html: `<div style="font-family:Arial,sans-serif"><h2>Verify your BuildLedger account</h2><p>Your one-time verification code is:</p><h1 style="letter-spacing:8px">${otp}</h1><p>This code expires after a short period. Do not share it.</p></div>`
  });
}

module.exports = { sendVerificationCode };
