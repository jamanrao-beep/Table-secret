const express = require("express");
const router = express.Router();
const crypto = require("node:crypto");
const { getDb } = require("../db/connection");
const { resolveAuth } = require("../lib/auth");
const { rateLimit } = require("../lib/rate-limit");
const {
  razorpayConfigured,
  razorpayKeyId,
  createOrder,
  createPaymentLink,
  createUpiQr,
  verifyCheckoutSignature,
  verifyWebhook
} = require("../lib/razorpay");
const {
  getPlan,
  isGuestEmail,
  getSubscription,
  settlePayment,
  contactFor,
  logAudit
} = require("../lib/saas");

/**
 * POST /api/payments/checkout
 * Starts a Razorpay Order ("web"), Payment Link ("link"), or single-use UPI QR ("qr").
 */
router.post("/checkout", async (req, res) => {
  try {
    if (!razorpayConfigured()) {
      return res.status(503).json({
        error: "Online payment is not switched on yet.",
        code: "not_configured"
      });
    }

    const { user } = await resolveAuth(req);
    if (!user) {
      return res.status(401).json({ error: "Please sign in to continue.", code: "none" });
    }
    if (user.role !== "admin" || !user.restaurantId) {
      return res.status(403).json({ error: "Only the restaurant manager can pay for a plan." });
    }
    if (await isGuestEmail(user.email)) {
      return res.status(403).json({ error: "Register your restaurant to choose a plan." });
    }

    const { plan: planKey, mode = "web" } = req.body || {};
    if (!planKey || !["web", "link", "qr"].includes(mode)) {
      return res.status(400).json({ error: "Choose a valid plan and payment mode." });
    }

    const rl = await rateLimit(`pay:${user.email.toLowerCase()}`, 12, 60 * 60 * 1000);
    if (!rl.allowed) {
      return res.status(429).json({ error: "Too many attempts. Please try again in a while." });
    }

    const plan = await getPlan(String(planKey));
    if (!plan || !plan.active) {
      return res.status(400).json({ error: "That plan is not available any more." });
    }

    const amountPaise = Math.round(plan.price * 100);
    if (!(amountPaise >= 100)) {
      return res.status(400).json({ error: "This plan has no price yet." });
    }

    const id = "pay_" + crypto.randomBytes(8).toString("hex");
    const now = new Date().toISOString();
    const who = await contactFor(user).catch(() => null);
    const notes = { payment_id: id, restaurant_id: user.restaurantId, plan: plan.key };

    let ref = "";
    let out;

    if (mode === "qr") {
      const closeBy = Math.floor(Date.now() / 1000) + 15 * 60;
      let qr;
      try {
        qr = await createUpiQr({
          amountPaise,
          name: "Table Secret",
          description: `${plan.label} plan`,
          notes,
          closeBy
        });
      } catch (e) {
        console.error("[Razorpay QR unavailable]", e.message);
        return res.status(502).json({
          error: "UPI QR is not available right now.",
          code: "qr_unavailable"
        });
      }
      ref = qr.id;
      const content = qr.image_content && qr.image_content.startsWith("upi://") ? qr.image_content : "";
      out = {
        upi: content,
        imageUrl: qr.image_url || "",
        expiresAt: new Date(closeBy * 1000).toISOString(),
        amount: amountPaise
      };
    } else if (mode === "link") {
      const link = await createPaymentLink({
        amountPaise,
        reference: id,
        description: `Table Secret ${plan.label} plan`,
        name: who?.name,
        email: who?.email,
        phone: who?.phone
      });
      ref = link.id;
      out = { url: link.short_url };
    } else {
      const order = await createOrder(amountPaise, id, notes);
      ref = order.id;
      out = {
        keyId: razorpayKeyId(),
        orderId: order.id,
        amount: order.amount,
        currency: order.currency,
        name: "Table Secret",
        description: `${plan.label} plan`,
        prefill: {
          name: who?.name || "",
          email: who?.email || "",
          contact: who?.phone || ""
        }
      };
    }

    const db = getDb();
    await db
      .prepare(
        "INSERT INTO payments (id, restaurant_id, plan_key, amount, status, kind, provider_ref, paid_by, created_at) VALUES (?, ?, ?, ?, 'created', ?, ?, ?, ?)"
      )
      .bind(
        id,
        user.restaurantId,
        plan.key,
        amountPaise,
        mode === "link" ? "link" : mode === "qr" ? "qr" : "order",
        ref,
        user.email.toLowerCase(),
        now
      )
      .run();

    return res.json({ ok: true, paymentId: id, ...out });
  } catch (err) {
    console.error("POST /api/payments/checkout error:", err);
    return res.status(503).json({ error: err.message || "Could not start the payment. Please try again." });
  }
});

/**
 * POST /api/payments/verify
 * Verifies Razorpay Checkout signature returned by browser modal and activates the plan.
 */
router.post("/verify", async (req, res) => {
  try {
    const { user } = await resolveAuth(req);
    if (!user || user.role !== "admin" || !user.restaurantId) {
      return res.status(401).json({ error: "Please sign in as the restaurant manager." });
    }

    const { orderId, paymentId, signature } = req.body || {};
    if (!orderId || !paymentId || !signature) {
      return res.status(400).json({ error: "Missing payment details." });
    }

    if (!verifyCheckoutSignature(orderId, paymentId, signature)) {
      return res.status(400).json({ error: "We could not confirm this payment." });
    }

    const db = getDb();
    const row = await db
      .prepare("SELECT restaurant_id FROM payments WHERE provider_ref = ?")
      .bind(orderId)
      .first();

    if (!row || row.restaurant_id !== user.restaurantId) {
      return res.status(404).json({ error: "We could not find this payment." });
    }

    const r = await settlePayment(orderId, paymentId);
    if (!r.ok) {
      return res.status(400).json({ error: "We could not confirm this payment." });
    }

    if (!r.already) {
      await logAudit({
        action: "subscription_updated",
        actorId: user.userId,
        actorEmail: user.email,
        actorRole: user.role,
        targetType: "restaurant",
        targetId: user.restaurantId,
        details: { change: "paid_online", plan: r.plan, payment: paymentId }
      });
    }

    return res.json({
      ok: true,
      subscription: await getSubscription(user.restaurantId)
    });
  } catch (err) {
    console.error("POST /api/payments/verify error:", err);
    return res.status(503).json({
      error: "Could not confirm the payment. If money was taken, your plan will switch on shortly."
    });
  }
});

/**
 * GET /api/payments/status?id=pay_...
 * Polled by QR checkout UI to know when Razorpay webhook settled the payment.
 */
router.get("/status", async (req, res) => {
  try {
    const { user } = await resolveAuth(req);
    if (!user) {
      return res.status(401).json({ error: "Please sign in to continue.", code: "none" });
    }

    const id = String(req.query.id || "");
    if (!/^pay_[a-f0-9]{16}$/.test(id)) {
      return res.status(404).json({ error: "Not found." });
    }

    const db = getDb();
    const row = await db
      .prepare("SELECT restaurant_id, status, plan_key FROM payments WHERE id = ?")
      .bind(id)
      .first();

    if (!row || row.restaurant_id !== user.restaurantId) {
      return res.status(404).json({ error: "Not found." });
    }

    const paid = row.status === "paid";
    return res
      .set("Cache-Control", "no-store")
      .json({
        status: paid ? "paid" : "waiting",
        plan: row.plan_key,
        subscription: paid ? await getSubscription(row.restaurant_id) : null
      });
  } catch (err) {
    console.error("GET /api/payments/status error:", err);
    return res.status(503).json({ error: "Could not check the payment." });
  }
});

/**
 * POST /api/payments/webhook
 * Signed webhook called directly by Razorpay servers (payment.captured, order.paid, payment_link.paid, qr_code.credited).
 */
router.post("/webhook", async (req, res) => {
  const raw = typeof req.rawBody === "string" ? req.rawBody : JSON.stringify(req.body || {});
  const sig = req.headers["x-razorpay-signature"] || "";

  if (!verifyWebhook(raw, String(sig))) {
    return res.status(400).json({ error: "Bad signature." });
  }

  try {
    const evt = JSON.parse(raw);
    const event = evt.event || "";
    let ref = "";
    let paymentId = "";
    let paid = null;

    if (event === "payment_link.paid") {
      ref = evt.payload?.payment_link?.entity?.id || "";
      paymentId = evt.payload?.payment?.entity?.id || "";
      paid = evt.payload?.payment_link?.entity?.amount_paid ?? evt.payload?.payment?.entity?.amount ?? null;
    } else if (event === "qr_code.credited") {
      ref = evt.payload?.qr_code?.entity?.id || "";
      paymentId = evt.payload?.payment?.entity?.id || "";
      paid = evt.payload?.payment?.entity?.amount ?? null;
    } else if (event === "order.paid" || event === "payment.captured") {
      ref = evt.payload?.order?.entity?.id || evt.payload?.payment?.entity?.order_id || "";
      paymentId = evt.payload?.payment?.entity?.id || "";
      paid = evt.payload?.payment?.entity?.amount ?? evt.payload?.order?.entity?.amount_paid ?? null;
    } else {
      return res.json({ ok: true, ignored: event });
    }

    if (!ref || !paymentId) {
      return res.json({ ok: true, ignored: "no reference" });
    }

    const r = await settlePayment(ref, paymentId, paid);
    if (r.ok && !r.already) {
      await logAudit({
        action: "subscription_updated",
        actorEmail: "razorpay",
        actorRole: "system",
        targetType: "restaurant",
        targetId: r.restaurantId,
        details: { change: "paid_online", plan: r.plan, payment: paymentId }
      });
    }

    if (!r.ok) {
      console.error("[razorpay webhook] not settled:", r.reason, ref, paymentId);
    }
    return res.json({ ok: true });
  } catch (err) {
    console.error("POST /api/payments/webhook error:", err);
    return res.status(500).json({ error: "Could not process." });
  }
});

module.exports = router;
