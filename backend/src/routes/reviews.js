const express = require("express");
const router = express.Router();
const crypto = require("node:crypto");
const { getDb } = require("../db/connection");
const { resolveAuth } = require("../lib/auth");

// GET /api/reviews?restaurant=...
router.get("/", async (req, res) => {
  try {
    const { user } = await resolveAuth(req);
    const restaurant = req.query.restaurant || (user ? user.restaurantId : null);
    if (!restaurant) return res.status(400).json({ error: "Restaurant is required." });

    const limit = Math.min(Number(req.query.limit || 50), 100);
    const db = getDb();
    const { results } = await db
      .prepare("SELECT * FROM reviews WHERE restaurant_id = ? ORDER BY created_at DESC LIMIT ?")
      .bind(restaurant, limit)
      .all();

    return res.json({
      reviews: results || [],
      hasMore: (results || []).length === limit
    });
  } catch (err) {
    return res.status(500).json({ error: "Failed to fetch reviews." });
  }
});

// POST /api/reviews (Customer submits review)
router.post("/", async (req, res) => {
  try {
    const { restaurant, restaurantId, rating, message, name } = req.body || {};
    const targetRestaurant = restaurant || restaurantId;

    if (!targetRestaurant || !rating || !message) {
      return res.status(400).json({ error: "Restaurant, rating, and message are required." });
    }

    const db = getDb();
    const id = "rev_" + crypto.randomBytes(8).toString("hex");
    const now = new Date().toISOString();

    await db
      .prepare("INSERT INTO reviews (id, restaurant_id, rating, message, name, created_at) VALUES (?, ?, ?, ?, ?, ?)")
      .bind(id, targetRestaurant, Math.min(Math.max(Number(rating) || 5, 1), 5), String(message).trim(), name || "", now)
      .run();

    return res.status(201).json({ ok: true, id });
  } catch (err) {
    return res.status(500).json({ error: "Failed to submit review." });
  }
});

// PATCH /api/reviews (Mark as read)
router.patch("/", async (req, res) => {
  try {
    const { user } = await resolveAuth(req);
    if (!user) return res.status(401).json({ error: "Unauthorized." });

    const { id } = req.body || {};
    if (!id) return res.status(400).json({ error: "Review ID is required." });

    const db = getDb();
    const now = new Date().toISOString();
    await db.prepare("UPDATE reviews SET read_at = ? WHERE id = ?").bind(now, id).run();

    return res.json({ ok: true, readAt: now });
  } catch (err) {
    return res.status(500).json({ error: "Failed to mark review as read." });
  }
});

module.exports = router;
