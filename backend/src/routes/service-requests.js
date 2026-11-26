const express = require("express");
const router = express.Router();
const crypto = require("node:crypto");
const { getDb } = require("../db/connection");
const { resolveAuth } = require("../lib/auth");
const { sendPushToRestaurant } = require("../lib/push");

// GET /api/service-requests?restaurant=...
router.get("/", async (req, res) => {
  try {
    const { user } = await resolveAuth(req);
    const restaurant = req.query.restaurant || (user ? user.restaurantId : null);
    if (!restaurant) return res.status(400).json({ error: "Restaurant is required." });

    const db = getDb();
    const { results } = await db
      .prepare("SELECT * FROM service_requests WHERE restaurant_id = ? AND status = 'open' ORDER BY created_at DESC")
      .bind(restaurant)
      .all();

    return res.json({ requests: results || [] });
  } catch (err) {
    return res.status(500).json({ error: "Failed to fetch service requests." });
  }
});

// POST /api/service-requests (Customer request)
router.post("/", async (req, res) => {
  try {
    const { restaurant, restaurantId, tableLabel, kind } = req.body || {};
    const targetRestaurant = restaurant || restaurantId;
    if (!targetRestaurant || !tableLabel || !kind) {
      return res.status(400).json({ error: "Restaurant, tableLabel, and kind are required." });
    }

    const db = getDb();
    const id = "sr_" + crypto.randomBytes(8).toString("hex");
    const now = new Date().toISOString();

    await db
      .prepare("INSERT INTO service_requests (id, restaurant_id, table_label, kind, status, created_at) VALUES (?, ?, ?, ?, 'open', ?)")
      .bind(id, targetRestaurant, String(tableLabel), String(kind), now)
      .run();

    sendPushToRestaurant(targetRestaurant, {
      title: `Table ${tableLabel} Request`,
      body: `Customer called for ${kind}`,
      data: { requestId: id, tableLabel, kind }
    }).catch(() => {});

    return res.status(201).json({ ok: true, id, status: "open" });
  } catch (err) {
    return res.status(500).json({ error: "Failed to create service request." });
  }
});

// PATCH /api/service-requests (Staff resolves)
router.patch("/", async (req, res) => {
  try {
    const { user } = await resolveAuth(req);
    if (!user) return res.status(401).json({ error: "Unauthorized." });

    const { id } = req.body || {};
    if (!id) return res.status(400).json({ error: "Request ID is required." });

    const db = getDb();
    const now = new Date().toISOString();

    await db
      .prepare("UPDATE service_requests SET status = 'resolved', resolved_at = ?, resolved_by = ? WHERE id = ?")
      .bind(now, user.displayName, id)
      .run();

    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ error: "Failed to resolve service request." });
  }
});

module.exports = router;
