const express = require("express");
const router = express.Router();
const crypto = require("node:crypto");
const { getDb } = require("../db/connection");
const { resolveAuth } = require("../lib/auth");
const { hashPassword, generateTemporaryPassword } = require("../lib/passwords");

// GET /api/waiters?restaurant=...
router.get("/", async (req, res) => {
  try {
    const { user } = await resolveAuth(req);
    if (!user) return res.status(401).json({ error: "Unauthorized." });

    const restaurant = req.query.restaurant || user.restaurantId;
    if (!restaurant) return res.status(400).json({ error: "Restaurant is required." });

    if (user.role !== "super_admin" && user.restaurantId !== restaurant) {
      return res.status(403).json({ error: "Access denied." });
    }

    const db = getDb();
    const { results } = await db
      .prepare(
        `SELECT w.email, w.name, w.created_at, a.id as account_id, a.status, a.must_change_password
         FROM waiters w
         LEFT JOIN accounts a ON LOWER(a.email) = LOWER(w.email)
         WHERE w.restaurant_id = ?
         ORDER BY w.created_at DESC`
      )
      .bind(restaurant)
      .all();

    return res.json({ waiters: results || [] });
  } catch (err) {
    console.error("[GET /waiters error]", err);
    return res.status(500).json({ error: "Failed to fetch waiters." });
  }
});

// POST /api/waiters (Add waiter)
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

    // Add waiter account
    await db
      .prepare(
        `REPLACE INTO accounts (id, email, password_hash, name, role, restaurant_id, status, must_change_password, session_version, created_at, updated_at)
         VALUES (?, ?, ?, ?, 'waiter', ?, 'active', 1, 1, ?, ?)`
      )
      .bind(accountId, normalizedEmail, passwordHash, String(name).trim(), targetRestaurant, now, now)
      .run();

    // Add to waiters table
    await db
      .prepare("REPLACE INTO waiters (restaurant_id, email, name, created_at) VALUES (?, ?, ?, ?)")
      .bind(targetRestaurant, normalizedEmail, String(name).trim(), now)
      .run();

    return res.status(201).json({
      ok: true,
      waiter: {
        email: normalizedEmail,
        name,
        temporaryPassword: initialPassword
      }
    });
  } catch (err) {
    console.error("[POST /waiters error]", err);
    return res.status(500).json({ error: "Failed to add waiter." });
  }
});

// DELETE /api/waiters
router.delete("/", async (req, res) => {
  try {
    const { user } = await resolveAuth(req);
    if (!user) return res.status(401).json({ error: "Unauthorized." });

    const { restaurant, email } = req.body || req.query || {};
    const targetRestaurant = restaurant || user.restaurantId;

    if (!targetRestaurant || !email) {
      return res.status(400).json({ error: "Restaurant and email are required." });
    }

    if (user.role !== "super_admin" && user.restaurantId !== targetRestaurant) {
      return res.status(403).json({ error: "Forbidden." });
    }

    const normalized = String(email).trim().toLowerCase();
    const db = getDb();

    await db.prepare("DELETE FROM waiters WHERE restaurant_id = ? AND LOWER(email) = ?").bind(targetRestaurant, normalized).run();
    await db.prepare("DELETE FROM accounts WHERE LOWER(email) = ? AND restaurant_id = ?").bind(normalized, targetRestaurant).run();

    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ error: "Failed to delete waiter." });
  }
});

module.exports = router;
