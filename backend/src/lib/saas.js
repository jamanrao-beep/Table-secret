const crypto = require("node:crypto");
const { getDb } = require("../db/connection");

const TRIAL_BASE_DAYS = 7;
const TRIAL_BONUS_DAYS = 7;
const TRIAL_DAYS = TRIAL_BASE_DAYS + TRIAL_BONUS_DAYS;
const GUEST_DAYS = 7;

const DEFAULT_PLANS = [
  {
    key: "monthly",
    label: "Monthly",
    price: 2999,
    strike: 4999,
    months: 1,
    blurb: "Pay month to month",
    best: false,
    active: true,
    sort: 1
  },
  {
    key: "yearly",
    label: "Yearly",
    price: 24999,
    strike: 59999,
    months: 12,
    blurb: "Best saver, 12 months",
    best: true,
    active: true,
    sort: 2
  },
  {
    key: "half_yearly",
    label: "Half-yearly",
    price: 14999,
    strike: 29999,
    months: 6,
    blurb: "6 months, one payment",
    best: false,
    active: true,
    sort: 3
  }
];

function toPlan(r) {
  return {
    key: r.plan_key,
    label: r.label,
    price: Number(r.price),
    strike: Number(r.strike),
    months: Number(r.months),
    blurb: r.blurb || "",
    best: Boolean(r.best),
    active: Boolean(r.active),
    sort: Number(r.sort)
  };
}

/**
 * List plans from MySQL, seeding defaults once if the plans table is empty.
 */
async function listPlans({ activeOnly = false } = {}) {
  const db = getDb();
  const countRow = await db.prepare("SELECT COUNT(*) AS n FROM plans").first();
  if (!Number(countRow?.n || 0)) {
    const now = new Date().toISOString();
    for (const p of DEFAULT_PLANS) {
      await db
        .prepare(
          "INSERT IGNORE INTO plans (plan_key, label, price, strike, months, blurb, best, active, sort, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
        )
        .bind(p.key, p.label, p.price, p.strike, p.months, p.blurb, p.best ? 1 : 0, p.active ? 1 : 0, p.sort, now)
        .run();
    }
  }

  const sql = `SELECT plan_key, label, price, strike, months, blurb, best, active, sort FROM plans ${
    activeOnly ? "WHERE active = 1" : ""
  } ORDER BY sort, price`;
  const { results } = await db.prepare(sql).all();
  return (results || []).map(toPlan);
}

/**
 * Fetch a single plan by its plan_key.
 */
async function getPlan(key) {
  await listPlans();
  const db = getDb();
  const r = await db
    .prepare("SELECT plan_key, label, price, strike, months, blurb, best, active, sort FROM plans WHERE plan_key = ?")
    .bind(key)
    .first();
  return r ? toPlan(r) : null;
}

/**
 * Check if an account belongs to a temporary guest sandbox.
 */
async function isGuestEmail(email) {
  if (!email) return false;
  const db = getDb();
  const row = await db
    .prepare("SELECT email FROM guest_accounts WHERE LOWER(email) = ?")
    .bind(String(email).trim().toLowerCase())
    .first();
  return Boolean(row);
}

/**
 * Normalize a restaurant subscription status for web & mobile UIs.
 */
async function getSubscription(restaurantId) {
  if (!restaurantId) {
    return { status: "none", plan: "", endsAt: null, msLeft: 0, requestedPlan: "" };
  }
  const db = getDb();
  const row = await db
    .prepare("SELECT status, plan, trial_ends_at, period_end, requested_plan FROM subscriptions WHERE restaurant_id = ?")
    .bind(restaurantId)
    .first();

  if (!row) {
    return { status: "none", plan: "", endsAt: null, msLeft: 0, requestedPlan: "" };
  }

  const isActive = row.status === "active";
  const endsAt = isActive ? row.period_end : row.trial_ends_at;
  const msLeft = endsAt ? new Date(endsAt).getTime() - Date.now() : 0;
  const status = msLeft > 0 ? (isActive ? "active" : "trial") : "expired";

  return {
    status,
    plan: row.plan || "",
    endsAt: endsAt || null,
    msLeft: Math.max(0, msLeft),
    requestedPlan: row.requested_plan || ""
  };
}

/**
 * Activate or extend a paid subscription plan on a restaurant.
 */
async function activatePlan(restaurantId, planKey, by) {
  const chosen = await getPlan(planKey);
  if (!chosen) throw new Error("That plan no longer exists.");

  const db = getDb();
  const now = new Date();
  const current = await getSubscription(restaurantId);
  const renewing = current.status === "active" && current.plan === planKey && Boolean(current.endsAt);
  const end = new Date(renewing ? new Date(current.endsAt) : now);
  end.setMonth(end.getMonth() + chosen.months);

  const have = await db
    .prepare("SELECT restaurant_id FROM subscriptions WHERE restaurant_id = ?")
    .bind(restaurantId)
    .first();

  if (have) {
    await db
      .prepare(
        "UPDATE subscriptions SET status = 'active', plan = ?, period_end = ?, requested_plan = NULL, requested_at = NULL, updated_at = ?, updated_by = ? WHERE restaurant_id = ?"
      )
      .bind(planKey, end.toISOString(), now.toISOString(), by, restaurantId)
      .run();
  } else {
    await db
      .prepare(
        "INSERT INTO subscriptions (restaurant_id, status, plan, period_end, updated_at, updated_by) VALUES (?, 'active', ?, ?, ?, ?)"
      )
      .bind(restaurantId, planKey, end.toISOString(), now.toISOString(), by)
      .run();
  }

  return end.toISOString();
}

/**
 * Idempotently settle an online payment and activate the matching plan.
 */
async function settlePayment(providerRef, paymentId, paidPaise = null) {
  const db = getDb();
  const row = await db
    .prepare("SELECT id, restaurant_id, plan_key, amount, status FROM payments WHERE provider_ref = ?")
    .bind(providerRef)
    .first();

  if (!row) return { ok: false, reason: "unknown" };
  if (row.status === "paid") {
    return { ok: true, already: true, restaurantId: row.restaurant_id, plan: row.plan_key };
  }
  if (paidPaise != null && Number(paidPaise) !== Number(row.amount)) {
    return { ok: false, reason: "amount" };
  }

  const now = new Date().toISOString();
  const claim = await db
    .prepare("UPDATE payments SET status = 'paid', provider_payment = ?, paid_at = ? WHERE id = ? AND status = 'created'")
    .bind(paymentId, now, row.id)
    .run();

  if (!claim.meta?.changes) {
    return { ok: true, already: true, restaurantId: row.restaurant_id, plan: row.plan_key };
  }

  try {
    await activatePlan(row.restaurant_id, row.plan_key, `payment:${paymentId}`);
  } catch (err) {
    await db
      .prepare("UPDATE payments SET status = 'created', paid_at = NULL WHERE id = ?")
      .bind(row.id)
      .run()
      .catch(() => {});
    throw err;
  }

  return { ok: true, already: false, restaurantId: row.restaurant_id, plan: row.plan_key };
}

/**
 * Fetch contact details for Razorpay checkout prefill.
 */
async function contactFor(user) {
  const out = {
    role: user.role === "admin" ? "manager" : user.role,
    name: user.displayName || undefined,
    email: undefined,
    phone: undefined,
    restaurantId: user.restaurantId
  };
  try {
    const db = getDb();
    if (user.restaurantId) {
      const r = await db
        .prepare("SELECT name, contact_phone, contact_email FROM restaurants WHERE id = ?")
        .bind(user.restaurantId)
        .first();
      if (out.role === "manager") {
        const reg = await db
          .prepare("SELECT owner_name, phone, contact_email FROM registration_requests WHERE restaurant_id = ? ORDER BY created_at DESC")
          .bind(user.restaurantId)
          .first();
        out.name = reg?.owner_name || out.name;
        out.email = reg?.contact_email || r?.contact_email || out.email;
        out.phone = reg?.phone || r?.contact_phone || out.phone;
      }
    }
  } catch {}
  return out;
}

/**
 * Write an entry to the audit_logs table without throwing if non-critical.
 */
async function logAudit({ action, actorId = null, actorEmail = null, actorRole = null, targetType = null, targetId = null, details = null }) {
  try {
    const db = getDb();
    const id = "aud_" + crypto.randomBytes(8).toString("hex");
    await db
      .prepare(
        "INSERT INTO audit_logs (id, action, actor_id, actor_email, actor_role, target_type, target_id, details, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
      )
      .bind(id, action, actorId, actorEmail, actorRole, targetType, targetId, details ? JSON.stringify(details) : null, new Date().toISOString())
      .run();
  } catch (err) {
    console.warn("[logAudit]", err.message);
  }
}

module.exports = {
  TRIAL_BASE_DAYS,
  TRIAL_BONUS_DAYS,
  TRIAL_DAYS,
  GUEST_DAYS,
  listPlans,
  getPlan,
  isGuestEmail,
  getSubscription,
  activatePlan,
  settlePayment,
  contactFor,
  logAudit
};
