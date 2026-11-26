const express = require("express");
const router = express.Router();
const { getDb } = require("../db/connection");
const { resolveAuth } = require("../lib/auth");

// POST /api/push-tokens
router.post("/", async (req, res) => {
  try {
    const { user } = await resolveAuth(req);
    const { token, platform } = req.body || {};

    if (!token || typeof token !== "string" || !token.startsWith("ExponentPushToken")) {
      return res.status(400).json({ error: "Valid ExponentPushToken is required." });
    }

    const db = getDb();
    const now = new Date().toISOString();

    await db
      .prepare(
        `REPLACE INTO push_tokens (token, user_email, role, restaurant_id, platform, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .bind(
        token,
        user ? user.email : "anonymous",
        user ? user.role : "waiter",
        user ? user.restaurantId : null,
        platform || "expo",
        now
      )
      .run();

    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ error: "Failed to register push token." });
  }
});

module.exports = router;
