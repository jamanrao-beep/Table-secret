const express = require("express");
const router = express.Router();
const { getDb } = require("../db/connection");
const { resolveAuth } = require("../lib/auth");
const { razorpayConfigured, razorpayTestMode } = require("../lib/razorpay");
const {
  TRIAL_BASE_DAYS,
  TRIAL_BONUS_DAYS,
  TRIAL_DAYS,
  GUEST_DAYS,
  listPlans,
  getPlan,
  isGuestEmail,
  getSubscription
} = require("../lib/saas");

/**
 * GET /api/plans (public pricing) AND GET /api/subscription (signed-in billing page)
 */
router.get("/", async (req, res) => {
  try {
    const isSubEndpoint = req.baseUrl === "/api/subscription";

    if (isSubEndpoint) {
      const { user } = await resolveAuth(req);
      if (!user) {
        return res.status(401).json({ error: "Please sign in." });
      }
      const guest = await isGuestEmail(user.email);
      const sub = user.restaurantId && !guest ? await getSubscription(user.restaurantId) : null;
      const plans = await listPlans({ activeOnly: true });

      return res.set("Cache-Control", "no-store").json({
        guest,
        subscription: guest ? null : sub,
        plans,
        trialDays: TRIAL_DAYS,
        trialBaseDays: TRIAL_BASE_DAYS,
        trialBonusDays: TRIAL_BONUS_DAYS,
        payOnline: razorpayConfigured(),
        payTestMode: razorpayTestMode()
      });
    }

    const plans = await listPlans({ activeOnly: true });
    return res.set("Cache-Control", "no-store").json({
      plans,
      trialDays: TRIAL_DAYS,
      trialBaseDays: TRIAL_BASE_DAYS,
      trialBonusDays: TRIAL_BONUS_DAYS,
      guestDays: GUEST_DAYS,
      payOnline: razorpayConfigured()
    });
  } catch (err) {
    console.error("GET plans/subscription error:", err);
    return res.status(503).json({ error: "Could not load the plans." });
  }
});

/**
 * GET /api/subscription/current
 */
router.get("/current", async (req, res) => {
  try {
    const { user } = await resolveAuth(req);
    const restaurant = req.query.restaurant || (user ? user.restaurantId : null);
    if (!restaurant) return res.status(400).json({ error: "Restaurant is required." });

    const sub = await getSubscription(restaurant);
    return res.json({ subscription: sub });
  } catch (err) {
    return res.status(500).json({ error: "Failed to fetch subscription." });
  }
});

/**
 * POST /api/subscription (manual plan request when online payment is off)
 */
router.post("/", async (req, res) => {
  try {
    const { user } = await resolveAuth(req);
    if (!user || user.role !== "admin" || !user.restaurantId) {
      return res.status(403).json({ error: "Only the restaurant manager can choose a plan." });
    }
    if (await isGuestEmail(user.email)) {
      return res.status(403).json({ error: "Register your restaurant to choose a plan." });
    }

    const { plan } = req.body || {};
    if (!plan || typeof plan !== "string" || plan.length < 2 || plan.length > 20) {
      return res.status(400).json({ error: "Choose a plan." });
    }

    const wanted = await getPlan(plan);
    if (!wanted || !wanted.active) {
      return res.status(400).json({ error: "That plan is not available any more." });
    }

    const db = getDb();
    const now = new Date().toISOString();
    const exists = await db
      .prepare("SELECT restaurant_id FROM subscriptions WHERE restaurant_id = ?")
      .bind(user.restaurantId)
      .first();

    if (exists) {
      await db
        .prepare("UPDATE subscriptions SET requested_plan = ?, requested_at = ?, updated_at = ? WHERE restaurant_id = ?")
        .bind(plan, now, now, user.restaurantId)
        .run();
    } else {
      await db
        .prepare("INSERT INTO subscriptions (restaurant_id, status, requested_plan, requested_at, updated_at) VALUES (?, 'expired', ?, ?, ?)")
        .bind(user.restaurantId, plan, now, now)
        .run();
    }

    return res.json({ ok: true, plan });
  } catch (err) {
    console.error("POST /api/subscription error:", err);
    return res.status(503).json({ error: "Could not send your plan request." });
  }
});

module.exports = router;
