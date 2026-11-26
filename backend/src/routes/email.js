const express = require("express");
const router = express.Router();
const crypto = require("node:crypto");
const { getDb } = require("../db/connection");
const { sendMail, renderCodeEmail } = require("../lib/mailer");

const EMAIL_PROOF_SECRET = process.env.SESSION_SECRET || "email-proof-secret-tablesecret";

// POST /api/email/code
router.post("/code", async (req, res) => {
  try {
    const { email } = req.body || {};
    if (!email) return res.status(400).json({ error: "Email is required." });

    const clean = String(email).trim().toLowerCase();
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    const codeHash = crypto.createHash("sha256").update(code).digest("hex");
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
    const now = new Date().toISOString();

    const db = getDb();
    await db
      .prepare("REPLACE INTO email_codes (email, code_hash, expires_at, sent_at, attempts, sends, window_start) VALUES (?, ?, ?, ?, 0, 1, ?)")
      .bind(clean, codeHash, expiresAt, now, now)
      .run();

    await sendMail({
      to: clean,
      subject: "Your Table Secret Verification Code",
      html: renderCodeEmail(code, "email verification")
    });

    const isDev = process.env.NODE_ENV !== "production";
    return res.json({ ok: true, ...(isDev ? { devCode: code } : {}) });
  } catch (err) {
    return res.status(500).json({ error: "Failed to send verification code." });
  }
});

// POST /api/email/verify
router.post("/verify", async (req, res) => {
  try {
    const { email, code } = req.body || {};
    if (!email || !code) return res.status(400).json({ error: "Email and code are required." });

    const clean = String(email).trim().toLowerCase();
    const db = getDb();

    const entry = await db.prepare("SELECT code_hash, expires_at FROM email_codes WHERE email = ?").bind(clean).first();
    if (!entry || new Date(entry.expires_at) < new Date()) {
      return res.status(400).json({ error: "Verification code has expired." });
    }

    const inputHash = crypto.createHash("sha256").update(String(code).trim()).digest("hex");
    if (inputHash !== entry.code_hash) {
      return res.status(400).json({ error: "Incorrect verification code." });
    }

    await db.prepare("DELETE FROM email_codes WHERE email = ?").bind(clean).run();

    // Create signed proof token
    const proofPayload = `${clean}:${Date.now() + 30 * 60 * 1000}`;
    const proofSig = crypto.createHmac("sha256", EMAIL_PROOF_SECRET).update(proofPayload).digest("hex");
    const proof = `${Buffer.from(proofPayload).toString("base64url")}.${proofSig}`;

    return res.json({ ok: true, proof });
  } catch (err) {
    return res.status(500).json({ error: "Verification failed." });
  }
});

module.exports = router;
