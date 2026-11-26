const express = require("express");
const router = express.Router();
const crypto = require("node:crypto");
const { getDb } = require("../db/connection");
const { resolveAuth } = require("../lib/auth");
const { hashPassword, generateTemporaryPassword } = require("../lib/passwords");

// GET /api/managers?restaurant=...
router.get("/", async (req, res) => {
  try {
    const { user } = await resolveAuth(req);
    if (!user) return res.status(401).json({ error: "Unauthorized." });

    const restaurant = req.query.restaurant || user.restaurantId;
    if (!restaurant) return res.status(400).json({ error: "Restaurant is required." });

    if (user.role !== "super_admin" && user.restaurantId !== restaurant) {
      return res.status(403).json({ error: "Forbidden." });
    }

    const db = getDb();
    const { results } = await db
      .prepare(
        `SELECT a.id, a.email, a.name, a.role, a.status, a.must_change_password, a.created_at
         FROM restaurant_members rm
         JOIN accounts a ON LOWER(a.email) = LOWER(rm.email)
         WHERE rm.restaurant_id = ?
         ORDER BY a.created_at DESC`
      )
      .bind(restaurant)
      .all();

    return res.json({ managers: results || [] });
  } catch (err) {
    return res.status(500).json({ error: "Failed to fetch managers." });
  }
});

// POST /api/managers (Super Admin or Owner adding a manager)
router.post("/", async (req, res) => {
  try {
    const { user } = await resolveAuth(req);
    if (!user) return res.status(401).json({ error: "Unauthorized." });

    const { restaurant, email, name, password } = req.body || {};
    const targetRestaurant = restaurant || user.restaurantId;

    if (!targetRestaurant || !email || !name) {
      return res.status(400).json({ error: "Restaurant, email, and name are required." });
    }

    if (user.role !== "super_admin" && user.restaurantId !== targetRestaurant) {
      return res.status(403).json({ error: "Forbidden." });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const db = getDb();
    const now = new Date().toISOString();

    const initialPassword = password || generateTemporaryPassword();
    const passwordHash = await hashPassword(initialPassword);
    const accountId = "acc_" + crypto.randomBytes(8).toString("hex");

    await db
      .prepare(
        `REPLACE INTO accounts (id, email, password_hash, name, role, restaurant_id, status, must_change_password, session_version, created_at, updated_at)
         VALUES (?, ?, ?, ?, 'admin', ?, 'active', 1, 1, ?, ?)`
      )
      .bind(accountId, normalizedEmail, passwordHash, String(name).trim(), targetRestaurant, now, now)
      .run();

    await db
      .prepare("REPLACE INTO restaurant_members (restaurant_id, email) VALUES (?, ?)")
      .bind(targetRestaurant, normalizedEmail)
      .run();

    return res.status(201).json({
      ok: true,
      manager: {
        email: normalizedEmail,
        name,
        temporaryPassword: initialPassword
      }
    });
  } catch (err) {
    return res.status(500).json({ error: "Failed to add manager." });
  }
});

module.exports = router;
