const crypto = require("node:crypto");

const BASE = () => process.env.RAZORPAY_API_BASE || "https://api.razorpay.com";
const keyId = () => (process.env.RAZORPAY_KEY_ID || "").trim();
const keySecret = () => (process.env.RAZORPAY_KEY_SECRET || "").trim();
const webhookSecret = () => (process.env.RAZORPAY_WEBHOOK_SECRET || "").trim();

const razorpayConfigured = () => Boolean(keyId() && keySecret());
const razorpayKeyId = () => keyId();
const razorpayTestMode = () => keyId().startsWith("rzp_test_");

/**
 * Call Razorpay REST API directly over HTTPS using HTTP Basic Auth.
 */
async function call(path, body) {
  const res = await fetch(BASE() + path, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Basic " + Buffer.from(`${keyId()}:${keySecret()}`).toString("base64")
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error?.description || `Razorpay said ${res.status}.`);
  }
  return data;
}

/**
 * Create a Razorpay order for website Checkout popup (amounts in paise).
 */
function createOrder(amountPaise, receipt, notes) {
  return call("/v1/orders", {
    amount: amountPaise,
    currency: "INR",
    receipt,
    notes
  });
}

/**
 * Create a hosted Payment Link (used by the mobile app for card/netbanking).
 */
function createPaymentLink(p) {
  return call("/v1/payment_links", {
    amount: p.amountPaise,
    currency: "INR",
    reference_id: p.reference,
    description: p.description,
    customer: {
      name: p.name || undefined,
      email: p.email || undefined,
      contact: p.phone || undefined
    },
    notify: { sms: false, email: false },
    reminder_enable: false,
    callback_url: p.callbackUrl,
    callback_method: p.callbackUrl ? "get" : undefined
  });
}

/**
 * Create a single-use dynamic UPI QR for the exact amount.
 */
function createUpiQr(p) {
  return call("/v1/payments/qr_codes", {
    type: "upi_qr",
    name: p.name,
    usage: "single_use",
    fixed_amount: true,
    payment_amount: p.amountPaise,
    description: p.description,
    close_by: p.closeBy,
    notes: p.notes
  });
}

function safeEqual(a, b) {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

/**
 * Verify Razorpay Checkout signature: HMAC-SHA256(orderId|paymentId, keySecret).
 */
function verifyCheckoutSignature(orderId, paymentId, signature) {
  if (!keySecret() || !orderId || !paymentId || !signature) return false;
  const expected = crypto
    .createHmac("sha256", keySecret())
    .update(`${orderId}|${paymentId}`)
    .digest("hex");
  return safeEqual(expected, signature);
}

/**
 * Verify Razorpay Webhook signature: HMAC-SHA256(rawBody, webhookSecret).
 */
function verifyWebhook(rawBody, signature) {
  if (!webhookSecret() || !signature || typeof rawBody !== "string") return false;
  const expected = crypto
    .createHmac("sha256", webhookSecret())
    .update(rawBody)
    .digest("hex");
  return safeEqual(expected, signature);
}

module.exports = {
  razorpayConfigured,
  razorpayKeyId,
  razorpayTestMode,
  createOrder,
  createPaymentLink,
  createUpiQr,
  verifyCheckoutSignature,
  verifyWebhook
};
