const express = require("express");
const router = express.Router();
const crypto = require("node:crypto");
const { getDb } = require("../db/connection");
const { resolveAuth } = require("../lib/auth");
const { encodeQrSlug } = require("../lib/qr-token");

// GET /api/restaurants
router.get("/", async (req, res) => {
  try {
    const { user } = await resolveAuth(req);
    const db = getDb();
    const adminMode = req.query.admin === "1" || req.query.admin === "true";

    if (adminMode && user && user.role === "super_admin") {
      const { results } = await db
        .prepare("SELECT id, name, slug, address, contact_phone, contact_email, status, manager_qr_visible, created_at FROM restaurants WHERE status != 'archived' ORDER BY created_at DESC")
        .all();
      const restaurants = (results || []).map((r) => {
        const qrSlug = encodeQrSlug(r.id);
        return {
          ...r,
          qr_slug: qrSlug,
          qr_url: `/r/${qrSlug}`
        };
      });
      return res.json({ restaurants });
    }

    const restaurantId = req.query.id || req.query.restaurant || (user ? user.restaurantId : null);
    if (restaurantId) {
      const rest = await db
        .prepare("SELECT * FROM restaurants WHERE id = ? OR slug = ?")
        .bind(restaurantId, restaurantId)
        .first();

      if (!rest) return res.status(404).json({ error: "Restaurant not found." });
      const qrSlug = encodeQrSlug(rest.id);
      return res.json({
        restaurant: {
          ...rest,
          qr_slug: qrSlug,
          qr_url: `/r/${qrSlug}`
        }
      });
    }

    if (user && user.restaurantId) {
      const rest = await db.prepare("SELECT * FROM restaurants WHERE id = ?").bind(user.restaurantId).first();
      const qrSlug = encodeQrSlug(rest?.id || user.restaurantId);
      return res.json({
        restaurant: {
          ...rest,
          qr_slug: qrSlug,
          qr_url: `/r/${qrSlug}`
        }
      });
    }

    return res.status(400).json({ error: "Restaurant ID is required." });
  } catch (err) {
    console.error("[GET /restaurants error]", err);
    return res.status(500).json({ error: "Failed to fetch restaurants." });
  }
});

// PATCH /api/restaurants
router.patch("/", async (req, res) => {
  try {
    const { user } = await resolveAuth(req);
    if (!user) return res.status(401).json({ error: "Unauthorized." });

    const { id, name, address, contactPhone, contactEmail, welcomeMessage, note, manager_qr_visible } = req.body || {};
    const targetId = id || user.restaurantId;

    if (!targetId) return res.status(400).json({ error: "Restaurant ID is required." });
    if (user.role !== "super_admin" && user.restaurantId !== targetId) {
      return res.status(403).json({ error: "Forbidden." });
    }

    const db = getDb();
    const now = new Date().toISOString();
    let updates = ["updated_at = ?"];
    let params = [now];

    if (name !== undefined) { updates.push("name = ?"); params.push(name); }
    if (address !== undefined) { updates.push("address = ?"); params.push(address); }
    if (contactPhone !== undefined) { updates.push("contact_phone = ?"); params.push(contactPhone); }
    if (contactEmail !== undefined) { updates.push("contact_email = ?"); params.push(contactEmail); }
    if (welcomeMessage !== undefined) { updates.push("welcome_message = ?"); params.push(welcomeMessage); }
    if (note !== undefined) { updates.push("note = ?"); params.push(note); }
    if (manager_qr_visible !== undefined) {
      updates.push("manager_qr_visible = ?");
      params.push(manager_qr_visible ? 1 : 0);
    }

    params.push(targetId);
    await db.prepare(`UPDATE restaurants SET ${updates.join(", ")} WHERE id = ?`).bind(...params).run();

    return res.json({ ok: true });
  } catch (err) {
    console.error("[PATCH /restaurants error]", err);
    return res.status(500).json({ error: "Failed to update restaurant." });
  }
});

module.exports = router;
