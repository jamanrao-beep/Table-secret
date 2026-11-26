const express = require("express");
const router = express.Router();
const { getDb } = require("../db/connection");
const { resolveAuth } = require("../lib/auth");

const DEFAULT_PLANS = [
  {
    plan_key: "starter",
    label: "Starter",
    price: 999,
    strike: 1499,
    months: 1,
    blurb: "Perfect for single restaurant or cafe with up to 15 tables.",
    best: 0,
    active: 1,
    sort: 1
  },
  {
    plan_key: "growth",
    label: "Growth Pro",
    price: 2499,
    strike: 3499,
    months: 3,
    blurb: "Ideal for busy dining establishments with full analytics & waiter controls.",
    best: 1,
    active: 1,
    sort: 2
  },
  {
    plan_key: "annual",
    label: "Annual VIP",
    price: 7999,
    strike: 11999,
    months: 12,
    blurb: "Maximum savings, unlimited tables, priority support & custom branding.",
    best: 0,
    active: 1,
    sort: 3
  }
];

// GET /api/plans
router.get("/", async (req, res) => {
  try {
    const db = getDb();
    let plans = [];
    try {
      const { results } = await db.prepare("SELECT * FROM plans WHERE active = 1 ORDER BY sort ASC").all();
      plans = results || [];
    } catch {}

    if (plans.length === 0) {
      plans = DEFAULT_PLANS;
    }

    return res.json({
      plans,
      trialDays: 14,
      trialBaseDays: 14,
      trialBonusDays: 0,
      payOnline: true
    });
  } catch (err) {
    return res.status(500).json({ error: "Failed to load plans." });
  }
});

// GET /api/subscription
router.get("/current", async (req, res) => {
  try {
    const { user } = await resolveAuth(req);
    const restaurant = req.query.restaurant || (user ? user.restaurantId : null);
    if (!restaurant) return res.status(400).json({ error: "Restaurant is required." });

    const db = getDb();
    const sub = await db.prepare("SELECT * FROM subscriptions WHERE restaurant_id = ?").bind(restaurant).first();

    return res.json({
      subscription: sub || {
        restaurant_id: restaurant,
        status: "trial",
        plan: "growth",
        trial_ends_at: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString()
      }
    });
  } catch (err) {
    return res.status(500).json({ error: "Failed to fetch subscription." });
  }
});

// POST /api/subscription
router.post("/", async (req, res) => {
  try {
    const { user } = await resolveAuth(req);
    if (!user) return res.status(401).json({ error: "Unauthorized." });

    const { plan, restaurant } = req.body || {};
    const targetRestaurant = restaurant || user.restaurantId;
    if (!targetRestaurant || !plan) {
      return res.status(400).json({ error: "Restaurant and plan are required." });
    }

    const db = getDb();
    const now = new Date().toISOString();

    await db
      .prepare(
        `INSERT INTO subscriptions (restaurant_id, status, plan, requested_plan, requested_at, updated_at, updated_by)
         VALUES (?, 'pending_payment', ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE requested_plan = VALUES(requested_plan), requested_at = VALUES(requested_at), updated_at = VALUES(updated_at), updated_by = VALUES(updated_by)`
      )
      .bind(targetRestaurant, plan, plan, now, now, user.email)
      .run();

    return res.json({ ok: true, plan });
  } catch (err) {
    return res.status(500).json({ error: "Failed to update subscription." });
  }
});

module.exports = router;
