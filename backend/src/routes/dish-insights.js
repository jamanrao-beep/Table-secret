const express = require("express");
const router = express.Router();
const { getDb } = require("../db/connection");
const { resolveAuth } = require("../lib/auth");

// GET /api/dish-insights?restaurant=...
router.get("/", async (req, res) => {
  try {
    const { user } = await resolveAuth(req);
    const restaurant = req.query.restaurant || (user ? user.restaurantId : null);
    if (!restaurant) return res.status(400).json({ error: "Restaurant is required." });

    const db = getDb();
    const { results } = await db
      .prepare(
        `SELECT di.*, nr.read_at
         FROM dish_insights_notifications di
         LEFT JOIN notification_reads nr ON nr.notification_id = di.id AND nr.user_email = ?
         WHERE di.restaurant_id = ?
         ORDER BY di.date DESC LIMIT 30`
      )
      .bind(user ? user.email : "", restaurant)
      .all();

    const notifications = (results || []).map((row) => ({
      ...row,
      read: Boolean(row.read_at),
      zero_sales_dishes: typeof row.zero_sales_dishes === "string" ? JSON.parse(row.zero_sales_dishes || "[]") : row.zero_sales_dishes
    }));

    return res.json({ notifications });
  } catch (err) {
    return res.status(500).json({ error: "Failed to fetch dish insights." });
  }
});

// POST /api/dish-insights (Mark read)
router.post("/", async (req, res) => {
  try {
    const { user } = await resolveAuth(req);
    if (!user) return res.status(401).json({ error: "Unauthorized." });

    const { action, notificationId } = req.body || {};
    if (action === "mark_read" && notificationId) {
      const db = getDb();
      const now = new Date().toISOString();
      await db
        .prepare("REPLACE INTO notification_reads (notification_id, user_email, read_at) VALUES (?, ?, ?)")
        .bind(notificationId, user.email, now)
        .run();
      return res.json({ ok: true });
    }

    return res.status(400).json({ error: "Invalid action." });
  } catch (err) {
    return res.status(500).json({ error: "Failed to update notification." });
  }
});

// GET /api/dish-performance
router.get("/performance", async (req, res) => {
  try {
    const { user } = await resolveAuth(req);
    const restaurant = req.query.restaurant || (user ? user.restaurantId : null);
    if (!restaurant) return res.status(400).json({ error: "Restaurant is required." });

    const db = getDb();
    // Aggregate dish ratings and sales from orders
    const { results: orders } = await db
      .prepare("SELECT items FROM orders WHERE restaurant_id = ? AND status NOT IN ('cancelled', 'rejected') LIMIT 500")
      .bind(restaurant)
      .all();

    const dishCounts = {};
    for (const ord of orders || []) {
      const items = typeof ord.items === "string" ? JSON.parse(ord.items || "[]") : ord.items;
      for (const item of items || []) {
        const id = item.id || item.name;
        if (!dishCounts[id]) {
          dishCounts[id] = { id, name: item.name || id, qty: 0, revenue: 0 };
        }
        dishCounts[id].qty += Number(item.qty || 1);
        dishCounts[id].revenue += Number(item.price || 0) * Number(item.qty || 1);
      }
    }

    const dishes = Object.values(dishCounts).sort((a, b) => b.qty - a.qty);
    return res.json({ dishes });
  } catch (err) {
    return res.status(500).json({ error: "Failed to calculate performance." });
  }
});

module.exports = router;
