const express = require("express");
const router = express.Router();
const crypto = require("node:crypto");
const { getDb } = require("../db/connection");
const { resolveAuth } = require("../lib/auth");

// GET /api/support
router.get("/", async (req, res) => {
  try {
    const { user } = await resolveAuth(req);
    const db = getDb();

    let query = "SELECT * FROM support_questions";
    let params = [];

    if (user && user.role !== "super_admin") {
      query += " WHERE user_email = ? OR email = ?";
      params.push(user.email, user.email);
    }

    query += " ORDER BY created_at DESC LIMIT 50";
    const { results } = await db.prepare(query).bind(...params).all();

    const items = results || [];
    const unseen = items.filter((i) => !i.seen_at && i.reply).length;

    return res.json({ items, unseen });
  } catch (err) {
    return res.status(500).json({ error: "Failed to load support threads." });
  }
});

// POST /api/support
router.post("/", async (req, res) => {
  try {
    const { user } = await resolveAuth(req);
    const { question, name, email, restaurant } = req.body || {};

    const contactEmail = user ? user.email : email;
    if (!question || !contactEmail) {
      return res.status(400).json({ error: "Question and email are required." });
    }

    const db = getDb();
    const id = "sup_" + crypto.randomBytes(8).toString("hex");
    const now = new Date().toISOString();

    await db
      .prepare(
        `INSERT INTO support_questions (id, created_at, name, email, role, restaurant, question, emailed, user_email)
         VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)`
      )
      .bind(
        id,
        now,
        name || (user ? user.displayName : ""),
        contactEmail.toLowerCase(),
        user ? user.role : "guest",
        restaurant || (user ? user.restaurantId : ""),
        String(question).trim(),
        user ? user.email.toLowerCase() : null
      )
      .run();

    return res.status(201).json({ ok: true, id, email: contactEmail });
  } catch (err) {
    return res.status(500).json({ error: "Failed to submit support question." });
  }
});

// POST /api/support/seen
router.post("/seen", async (req, res) => {
  try {
    const { user } = await resolveAuth(req);
    if (!user) return res.json({ ok: true });

    const db = getDb();
    const now = new Date().toISOString();
    await db
      .prepare("UPDATE support_questions SET seen_at = ? WHERE user_email = ? AND seen_at IS NULL")
      .bind(now, user.email.toLowerCase())
      .run();

    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ error: "Failed to update seen." });
  }
});

module.exports = router;
