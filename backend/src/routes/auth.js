const express = require("express");
const router = express.Router();
const crypto = require("node:crypto");
const { getDb } = require("../db/connection");
const { authenticate, encodeSession, resolveAuth, AUTH_COOKIE_NAME } = require("../lib/auth");
const { hashPassword, verifyPassword } = require("../lib/passwords");
const { sendMail, renderCodeEmail } = require("../lib/mailer");

// POST /api/auth/login
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required." });
    }

    const clientIp = req.ip || req.headers["x-forwarded-for"] || "unknown";
    const result = await authenticate(email, password, clientIp);

    if (!result.user) {
      return res.status(result.rateLimited ? 429 : 401).json({
        error: result.error || "Invalid credentials."
      });
    }

    const token = encodeSession(result.user);
    res.cookie(AUTH_COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 7 * 24 * 60 * 60 * 1000
    });

    return res.json({
      token,
      user: {
        userId: result.user.userId,
        email: result.user.email,
        name: result.user.displayName,
        role: result.user.role,
        restaurantId: result.user.restaurantId,
        mustChangePassword: result.user.mustChangePassword
      }
    });
  } catch (err) {
    console.error("[Login route error]", err);
    return res.status(500).json({ error: "Server error during login." });
  }
});

// GET /api/auth/me
router.get("/me", async (req, res) => {
  try {
    const { user, reason } = await resolveAuth(req);
    if (!user) {
      return res.status(401).json({
        error: reason === "suspended" ? "Your account is suspended." : "Not signed in.",
        code: reason
      });
    }

    return res.json({
      user: {
        userId: user.userId,
        email: user.email,
        name: user.displayName,
        role: user.role,
        restaurantId: user.restaurantId,
        mustChangePassword: user.mustChangePassword
      }
    });
  } catch (err) {
    return res.status(500).json({ error: "Failed to resolve session." });
  }
});

// POST /api/auth/logout
router.post("/logout", async (req, res) => {
  try {
    const { everywhere } = req.body || {};
    const { user } = await resolveAuth(req);

    if (user && everywhere) {
      const db = getDb();
      await db
        .prepare("UPDATE accounts SET session_version = session_version + 1 WHERE id = ?")
        .bind(user.userId)
        .run();
    }

    res.clearCookie(AUTH_COOKIE_NAME);
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ error: "Logout failed." });
  }
});

// POST /api/auth/forgot
router.post("/forgot", async (req, res) => {
  try {
    const { email } = req.body || {};
    if (!email) return res.status(400).json({ error: "Email is required." });

    const normalized = String(email).trim().toLowerCase();
    const db = getDb();
    const acct = await db
      .prepare("SELECT id, email FROM accounts WHERE LOWER(email) = ?")
      .bind(normalized)
      .first();

    if (!acct) {
      // Return ok to prevent account enumeration
      return res.json({ ok: true });
    }

    const code = Math.floor(100000 + Math.random() * 900000).toString();
    const codeHash = crypto.createHash("sha256").update(code).digest("hex");
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
    const now = new Date().toISOString();

    await db
      .prepare("REPLACE INTO email_codes (email, code_hash, expires_at, sent_at, attempts, sends, window_start) VALUES (?, ?, ?, ?, 0, 1, ?)")
      .bind(normalized, codeHash, expiresAt, now, now)
      .run();

    await sendMail({
      to: normalized,
      subject: "Your Table Secret password reset code",
      html: renderCodeEmail(code, "password reset")
    });

    const isDev = process.env.NODE_ENV !== "production";
    return res.json({ ok: true, ...(isDev ? { devCode: code } : {}) });
  } catch (err) {
    return res.status(500).json({ error: "Failed to process forgot password." });
  }
});

// POST /api/auth/reset-password
router.post("/reset-password", async (req, res) => {
  try {
    const { email, code, newPassword } = req.body || {};
    if (!email || !code || !newPassword) {
      return res.status(400).json({ error: "Email, code, and newPassword are required." });
    }

    const normalized = String(email).trim().toLowerCase();
    const db = getDb();
    const entry = await db
      .prepare("SELECT code_hash, expires_at, attempts FROM email_codes WHERE email = ?")
      .bind(normalized)
      .first();

    if (!entry || new Date(entry.expires_at) < new Date()) {
      return res.status(400).json({ error: "The code is invalid or has expired." });
    }

    const inputHash = crypto.createHash("sha256").update(String(code).trim()).digest("hex");
    if (inputHash !== entry.code_hash) {
      await db.prepare("UPDATE email_codes SET attempts = attempts + 1 WHERE email = ?").bind(normalized).run();
      return res.status(400).json({ error: "Incorrect verification code." });
    }

    const newHash = await hashPassword(newPassword);
    const now = new Date().toISOString();

    await db
      .prepare("UPDATE accounts SET password_hash = ?, session_version = session_version + 1, must_change_password = 0, updated_at = ? WHERE LOWER(email) = ?")
      .bind(newHash, now, normalized)
      .run();

    await db.prepare("DELETE FROM email_codes WHERE email = ?").bind(normalized).run();

    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ error: "Password reset failed." });
  }
});

// POST /api/auth/change-password
router.post("/change-password", async (req, res) => {
  try {
    const { user } = await resolveAuth(req);
    if (!user) return res.status(401).json({ error: "Unauthorized." });

    const { currentPassword, newPassword } = req.body || {};
    if (!newPassword || newPassword.length < 6) {
      return res.status(400).json({ error: "New password must be at least 6 characters." });
    }

    const db = getDb();
    const acct = await db
      .prepare("SELECT password_hash FROM accounts WHERE id = ?")
      .bind(user.userId)
      .first();

    if (!acct) return res.status(404).json({ error: "Account not found." });

    // If account must change password, currentPassword check is optional if already authenticated with temp pass
    if (currentPassword) {
      const valid = await verifyPassword(currentPassword, acct.password_hash);
      if (!valid) return res.status(400).json({ error: "Incorrect current password." });
    }

    const newHash = await hashPassword(newPassword);
    const now = new Date().toISOString();

    await db
      .prepare("UPDATE accounts SET password_hash = ?, must_change_password = 0, updated_at = ? WHERE id = ?")
      .bind(newHash, now, user.userId)
      .run();

    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ error: "Failed to change password." });
  }
});

module.exports = router;
