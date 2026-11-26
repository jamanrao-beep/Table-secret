const express = require("express");
const router = express.Router();
const { getDb } = require("../db/connection");

const USERNAME_REGEX = /^[a-z0-9_]{3,20}$/;

// GET /api/usernames/check?username=...
router.get("/check", async (req, res) => {
  try {
    const username = String(req.query.username || "").trim().toLowerCase();
    if (!username) {
      return res.status(400).json({ error: "Username query parameter is required." });
    }

    if (!USERNAME_REGEX.test(username)) {
      return res.json({
        available: false,
        reason: "Username must be 3-20 lowercase characters, numbers or underscores."
      });
    }

    const db = getDb();
    const existing = await db
      .prepare("SELECT id FROM accounts WHERE LOWER(name) = ? OR LOWER(email) LIKE ?")
      .bind(username, `${username}@%`)
      .first();

    return res.json({
      available: !existing,
      reason: existing ? "This username is already taken." : undefined
    });
  } catch (err) {
    return res.status(500).json({ error: "Failed to check username." });
  }
});

module.exports = router;
