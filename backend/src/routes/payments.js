const express = require("express");
const router = express.Router();
const crypto = require("node:crypto");
const { getDb } = require("../db/connection");
const { resolveAuth } = require("../lib/auth");

// POST /api/payments/checkout
router.post("/checkout", async (req, res) => {
  try {
    const { user } = await resolveAuth(req);
    if (!user) return res.status(401).json({ error: "Unauthorized." });

    const { plan, mode = "qr", restaurant } = req.body || {};
    const targetRestaurant = restaurant || user.restaurantId;

    if (!targetRestaurant || !plan) {
      return res.status(400).json({ error: "Restaurant and plan are required." });
    }

    const db = getDb();
    const planRow = await db.prepare("SELECT * FROM plans WHERE plan_key = ?").bind(plan).first();
    const amount = Number(planRow?.price || 999);

    const paymentId = "pay_" + crypto.randomBytes(8).toString("hex");
    const now = new Date().toISOString();

    await db
      .prepare("INSERT INTO payments (id, restaurant_id, plan_key, amount, status, kind, created_at, paid_by) VALUES (?, ?, ?, ?, 'created', ?, ?, ?)")
      .bind(paymentId, targetRestaurant, plan, amount, mode, now, user.email)
      .run();

    // Standard UPI intent URI: upi://pay?pa=...&pn=TableSecret&am=...&cu=INR
    const upiId = process.env.UPI_ID || "tablesecret@okaxis";
    const upiUri = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent("Table Secret")}&am=${amount}&cu=INR&tr=${paymentId}`;
    const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(upiUri)}`;

    if (mode === "link") {
      return res.json({
        paymentId,
        url: `https://checkout.tablesecret.com/pay/${paymentId}`
      });
    }

    return res.json({
      paymentId,
      upi: upiUri,
      imageUrl: qrImageUrl,
      expiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString()
    });
  } catch (err) {
    return res.status(500).json({ error: "Checkout creation failed." });
  }
});

// GET /api/payments/status?id=...
router.get("/status", async (req, res) => {
  try {
    const paymentId = req.query.id;
    if (!paymentId) return res.status(400).json({ error: "Payment ID is required." });

    const db = getDb();
    const row = await db.prepare("SELECT status FROM payments WHERE id = ?").bind(paymentId).first();
    return res.json({ status: row?.status || "created" });
  } catch (err) {
    return res.status(500).json({ error: "Failed to fetch status." });
  }
});

module.exports = router;
