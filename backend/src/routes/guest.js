const express = require("express");
const router = express.Router();
const crypto = require("node:crypto");
const { getDb } = require("../db/connection");
const { encodeSession, AUTH_COOKIE_NAME } = require("../lib/auth");
const { hashPassword } = require("../lib/passwords");
const { sendMail, renderCodeEmail } = require("../lib/mailer");

// POST /api/guest/code (Sends OTP to guest email)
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
      subject: "Your Table Secret Demo Code",
      html: renderCodeEmail(code, "demo access")
    });

    const isDev = process.env.NODE_ENV !== "production";
    return res.json({ ok: true, ...(isDev ? { devCode: code } : {}) });
  } catch (err) {
    return res.status(500).json({ error: "Failed to send code." });
  }
});

// POST /api/guest (Validates code and returns temporary sandbox demo user)
router.post("/", async (req, res) => {
  try {
    const { email, code, name, phone } = req.body || {};
    if (!email) return res.status(400).json({ error: "Email is required." });

    const clean = String(email).trim().toLowerCase();
    const db = getDb();

    if (code) {
      const entry = await db.prepare("SELECT code_hash, expires_at FROM email_codes WHERE email = ?").bind(clean).first();
      if (!entry || new Date(entry.expires_at) < new Date()) {
        return res.status(400).json({ error: "Verification code has expired." });
      }
      const inputHash = crypto.createHash("sha256").update(String(code).trim()).digest("hex");
      if (inputHash !== entry.code_hash) {
        return res.status(400).json({ error: "Incorrect verification code." });
      }
    }

    const guestId = "gst_" + crypto.randomBytes(6).toString("hex");
    const guestRestId = "guest_demo_rest";
    const now = new Date().toISOString();
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

    await db
      .prepare("REPLACE INTO guest_accounts (email, restaurant_id, contact_email, contact_name, contact_phone, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
      .bind(clean, guestRestId, clean, name || "Guest User", phone || null, now, expiresAt)
      .run();

    const user = {
      userId: guestId,
      email: clean,
      displayName: name || "Demo Guest",
      role: "admin",
      restaurantId: guestRestId,
      sessionVersion: 1
    };

    const token = encodeSession(user);
    res.cookie(AUTH_COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      maxAge: 24 * 60 * 60 * 1000
    });

    return res.json({ token, user });
  } catch (err) {
    return res.status(500).json({ error: "Failed to create demo session." });
  }
});

module.exports = router;
