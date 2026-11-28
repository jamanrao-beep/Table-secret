const nodemailer = require("nodemailer");
const { getDb } = require("../db/connection");
const crypto = require("node:crypto");

let transporter = null;

function getTransporter() {
  if (transporter) return transporter;

  const host = process.env.SMTP_HOST || process.env.MAIL_HOST || "smtp.hostinger.com";
  const port = Number(process.env.SMTP_PORT || process.env.MAIL_PORT || 465);
  const user = process.env.SMTP_USER || process.env.MAIL_USER;
  const pass = process.env.SMTP_PASS || process.env.MAIL_PASS;

  if (!host || !user || !pass) {
    return null;
  }

  transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass }
  });

  return transporter;
}

async function sendMail({ to, subject, html, text }) {
  const mailer = getTransporter();
  const from = process.env.SMTP_FROM || `Table Secret <${process.env.SMTP_USER || "noreply@tablesecret.com"}>`;
  const mailId = "ml_" + crypto.randomBytes(12).toString("hex");
  const now = new Date().toISOString();

  if (!mailer) {
    console.log(`[Mailer Mock] Email to: ${to} | Subject: "${subject}" | (SMTP not configured)`);
    try {
      const db = getDb();
      await db
        .prepare("INSERT INTO mail_log (id, to_email, subject, sent, reason, created_at) VALUES (?, ?, ?, 0, 'SMTP not configured', ?)")
        .bind(mailId, to, subject, now)
        .run();
    } catch {}
    return { ok: true, mocked: true };
  }

  try {
    await mailer.sendMail({
      from,
      to,
      subject,
      text: text || html.replace(/<[^>]*>/g, ""),
      html
    });

    try {
      const db = getDb();
      await db
        .prepare("INSERT INTO mail_log (id, to_email, subject, sent, reason, created_at) VALUES (?, ?, ?, 1, NULL, ?)")
        .bind(mailId, to, subject, now)
        .run();
    } catch {}

    return { ok: true };
  } catch (err) {
    console.error("[Mailer Error]", err.message);
    try {
      const db = getDb();
      await db
        .prepare("INSERT INTO mail_log (id, to_email, subject, sent, reason, created_at) VALUES (?, ?, ?, 0, ?, ?)")
        .bind(mailId, to, subject, err.message.slice(0, 250), now)
        .run();
    } catch {}
    return { ok: false, error: err.message };
  }
}

function renderCodeEmail(code, type = "verification") {
  return `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e5e7eb; border-radius: 12px; background: #ffffff;">
      <h2 style="color: #f97316; margin-top: 0;">Table Secret</h2>
      <p style="font-size: 16px; color: #374151;">Here is your verification code for ${type}:</p>
      <div style="font-size: 32px; font-weight: bold; letter-spacing: 6px; color: #111827; background: #f3f4f6; padding: 16px; border-radius: 8px; text-align: center; margin: 24px 0;">
        ${code}
      </div>
      <p style="font-size: 14px; color: #6b7280;">This code is valid for 10 minutes. If you did not request this, please ignore this email.</p>
    </div>
  `;
}

module.exports = {
  sendMail,
  renderCodeEmail
};
