const express = require("express");
const router = express.Router();
const { getDb } = require("../db/connection");
const { resolveAuth } = require("../lib/auth");

// GET /api/sales?restaurant=...&month=YYYY-MM
router.get("/", async (req, res) => {
  try {
    const { user } = await resolveAuth(req);
    const restaurant = req.query.restaurant || (user ? user.restaurantId : null);
    if (!restaurant) return res.status(400).json({ error: "Restaurant is required." });

    if (user && user.role !== "super_admin" && user.restaurantId !== restaurant) {
      return res.status(403).json({ error: "Access denied." });
    }

    const month = req.query.month || new Date().toISOString().slice(0, 7); // e.g. "2026-11"
    const db = getDb();

    // Query completed/delivered orders for the given month
    const { results } = await db
      .prepare(
        `SELECT id, total, items, status, created_at, completed_at
         FROM orders
         WHERE restaurant_id = ?
           AND created_at LIKE ?
           AND status NOT IN ('cancelled', 'rejected')`
      )
      .bind(restaurant, `${month}%`)
      .all();

    const orders = results || [];
    const totalRevenue = orders.reduce((sum, o) => sum + (Number(o.total) || 0), 0);
    const orderCount = orders.length;
    const avgOrderValue = orderCount > 0 ? Math.round(totalRevenue / orderCount) : 0;

    // Daily breakdown
    const dailyMap = {};
    for (const o of orders) {
      const day = (o.created_at || "").slice(0, 10);
      if (!dailyMap[day]) dailyMap[day] = { date: day, orders: 0, revenue: 0 };
      dailyMap[day].orders += 1;
      dailyMap[day].revenue += Number(o.total) || 0;
    }

    return res.json({
      restaurant,
      month,
      revenue: totalRevenue,
      orders: orderCount,
      avgOrderValue,
      daily: Object.values(dailyMap).sort((a, b) => a.date.localeCompare(b.date))
    });
  } catch (err) {
    console.error("[GET /sales error]", err);
    return res.status(500).json({ error: "Failed to generate sales report." });
  }
});

module.exports = router;
