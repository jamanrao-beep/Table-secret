const express = require("express");
const router = express.Router();
const { getDb } = require("../db/connection");
const { resolveAuth } = require("../lib/auth");
const { decodeQrSlug } = require("../lib/qr-token");

// GET /api/menu?restaurant=...
router.get("/", async (req, res) => {
  try {
    const rawRestaurantId = req.query.restaurant || req.query.r;
    if (!rawRestaurantId) {
      return res.status(400).json({ error: "Restaurant ID is required." });
    }

    let restaurantId = rawRestaurantId;
    if (rawRestaurantId.startsWith("q_")) {
      const decoded = decodeQrSlug(rawRestaurantId);
      if (!decoded.valid) {
        return res.status(403).json({ error: "Invalid or tampered QR code. Manual URL modification is restricted." });
      }
      restaurantId = decoded.restaurantId;
    }

    const db = getDb();
    const row = await db
      .prepare("SELECT data, revision FROM menu WHERE id = ?")
      .bind(restaurantId)
      .first();

    if (!row || !row.data) {
      return res.json({
        menu: { categories: [], items: [] },
        revision: 0
      });
    }

    const parsed = typeof row.data === "string" ? JSON.parse(row.data) : row.data;
    return res.json({
      menu: parsed,
      revision: Number(row.revision || 1)
    });
  } catch (err) {
    console.error("[GET /menu error]", err);
    return res.status(500).json({ error: "Failed to fetch menu." });
  }
});

// POST /api/menu
router.post("/", async (req, res) => {
  try {
    const { user } = await resolveAuth(req);
    if (!user) return res.status(401).json({ error: "Unauthorized." });

    const restaurantId = req.body.restaurant || req.body.restaurantId || user.restaurantId;
    const menuData = req.body.menu || req.body;

    if (!restaurantId) {
      return res.status(400).json({ error: "Restaurant ID is required." });
    }

    if (user.role !== "super_admin" && user.restaurantId !== restaurantId) {
      return res.status(403).json({ error: "Forbidden. You cannot edit another restaurant's menu." });
    }

    const db = getDb();
    const current = await db
      .prepare("SELECT revision FROM menu WHERE id = ?")
      .bind(restaurantId)
      .first();

    const nextRevision = (current?.revision || 0) + 1;
    const jsonStr = JSON.stringify(menuData.categories ? menuData : { categories: [], items: menuData.items || [] });

    await db
      .prepare("REPLACE INTO menu (id, data, revision) VALUES (?, ?, ?)")
      .bind(restaurantId, jsonStr, nextRevision)
      .run();

    return res.json({
      ok: true,
      revision: nextRevision
    });
  } catch (err) {
    console.error("[POST /menu error]", err);
    return res.status(500).json({ error: "Failed to update menu." });
  }
});

module.exports = router;
