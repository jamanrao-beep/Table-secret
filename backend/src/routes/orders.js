const express = require("express");
const router = express.Router();
const crypto = require("node:crypto");
const { getDb } = require("../db/connection");
const { resolveAuth } = require("../lib/auth");
const { sendPushToRestaurant } = require("../lib/push");

// GET /api/orders
router.get("/", async (req, res) => {
  try {
    const { user } = await resolveAuth(req);
    const restaurant = req.query.restaurant || (user ? user.restaurantId : null);
    if (!restaurant) {
      return res.status(400).json({ error: "Restaurant is required." });
    }

    if (user && user.role !== "super_admin" && user.restaurantId !== restaurant) {
      return res.status(403).json({ error: "Access denied for this restaurant." });
    }

    const db = getDb();
    const status = req.query.status;
    const limit = Math.min(Number(req.query.limit || 50), 200);

    let query = "SELECT * FROM orders WHERE restaurant_id = ?";
    let params = [restaurant];

    if (status && status !== "all") {
      const statuses = status.split(",").map((s) => s.trim());
      query += ` AND status IN (${statuses.map(() => "?").join(",")})`;
      params.push(...statuses);
    }

    query += " ORDER BY created_at DESC LIMIT ?";
    params.push(limit);

    const { results } = await db.prepare(query).bind(...params).all();
    const orders = (results || []).map((row) => ({
      ...row,
      items: typeof row.items === "string" ? JSON.parse(row.items || "[]") : row.items,
      status_history: typeof row.status_history === "string" ? JSON.parse(row.status_history || "[]") : row.status_history
    }));

    return res.json({
      orders,
      hasMore: orders.length === limit
    });
  } catch (err) {
    console.error("[GET /orders error]", err);
    return res.status(500).json({ error: "Failed to fetch orders." });
  }
});

// POST /api/orders (Customer creates order)
router.post("/", async (req, res) => {
  try {
    const {
      restaurant,
      restaurantId,
      restaurantName,
      tableLabel,
      customerName,
      notes,
      items,
      total,
      customerToken
    } = req.body || {};

    const targetRestaurant = restaurant || restaurantId;
    if (!targetRestaurant || !tableLabel || !items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: "Missing required order fields." });
    }

    const db = getDb();
    const id = "ord_" + crypto.randomBytes(8).toString("hex");
    const now = new Date().toISOString();
    const requestHash = crypto.createHash("sha256").update(`${targetRestaurant}-${tableLabel}-${now}`).digest("hex").slice(0, 32);

    const calculatedTotal = Number(total) || items.reduce((sum, item) => sum + (Number(item.price || 0) * Number(item.qty || 1)), 0);

    await db
      .prepare(
        `INSERT INTO orders (
          id, restaurant_id, restaurant_name, table_label, customer_name, notes,
          items, total, status, request_hash, customer_token, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 'new', ?, ?, ?, ?)`
      )
      .bind(
        id,
        targetRestaurant,
        restaurantName || targetRestaurant,
        String(tableLabel),
        customerName || "",
        notes || "",
        JSON.stringify(items),
        calculatedTotal,
        requestHash,
        customerToken || null,
        now,
        now
      )
      .run();

    // Trigger push notification to waiters & managers of this restaurant
    sendPushToRestaurant(targetRestaurant, {
      title: `New Order: Table ${tableLabel}`,
      body: `${items.length} items (Total: ₹${calculatedTotal})`,
      data: { orderId: id, tableLabel }
    }).catch(() => {});

    return res.status(201).json({
      ok: true,
      orderId: id,
      total: calculatedTotal,
      status: "new"
    });
  } catch (err) {
    console.error("[POST /orders error]", err);
    return res.status(500).json({ error: "Failed to place order." });
  }
});

// PATCH /api/orders (Staff update status: accepted, preparing, delivered, cancelled)
router.patch("/", async (req, res) => {
  try {
    const { user } = await resolveAuth(req);
    if (!user) return res.status(401).json({ error: "Unauthorized." });

    const { id, status, cancellationReason, restaurant } = req.body || {};
    if (!id || !status) {
      return res.status(400).json({ error: "Order id and status are required." });
    }

    const db = getDb();
    const order = await db.prepare("SELECT * FROM orders WHERE id = ?").bind(id).first();
    if (!order) return res.status(404).json({ error: "Order not found." });

    if (user.role !== "super_admin" && user.restaurantId !== order.restaurant_id) {
      return res.status(403).json({ error: "Access denied." });
    }

    const now = new Date().toISOString();
    let updates = ["status = ?", "updated_at = ?"];
    let params = [status, now];

    if (status === "accepted") {
      updates.push("accepted_by = ?", "accepted_at = ?");
      params.push(user.displayName, now);
    } else if (status === "preparing") {
      updates.push("preparing_by = ?", "preparing_at = ?");
      params.push(user.displayName, now);
    } else if (status === "delivered" || status === "completed") {
      updates.push("delivered_by = ?", "delivered_at = ?", "completed_at = ?", "completed_by = ?");
      params.push(user.displayName, now, now, user.displayName);
    } else if (status === "cancelled") {
      updates.push(
        "cancelled_by = ?",
        "cancelled_by_id = ?",
        "cancelled_by_name = ?",
        "cancelled_by_role = ?",
        "cancellation_reason = ?",
        "cancelled_at = ?"
      );
      params.push(user.displayName, user.userId, user.displayName, user.role, cancellationReason || "Cancelled by staff", now);
    }

    params.push(id);
    await db.prepare(`UPDATE orders SET ${updates.join(", ")} WHERE id = ?`).bind(...params).run();

    return res.json({ ok: true, id, status });
  } catch (err) {
    console.error("[PATCH /orders error]", err);
    return res.status(500).json({ error: "Failed to update order status." });
  }
});

// GET /api/orders/status or /api/order-status
router.get("/status", async (req, res) => {
  try {
    const id = req.query.id;
    if (!id) return res.status(400).json({ error: "Order ID is required." });

    const db = getDb();
    const order = await db
      .prepare("SELECT id, restaurant_id, table_label, total, status, created_at, updated_at FROM orders WHERE id = ?")
      .bind(id)
      .first();

    if (!order) return res.status(404).json({ error: "Order not found." });
    return res.json(order);
  } catch (err) {
    return res.status(500).json({ error: "Failed to fetch status." });
  }
});

module.exports = router;
