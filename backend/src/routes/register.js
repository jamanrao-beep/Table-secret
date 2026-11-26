const express = require("express");
const router = express.Router();
const crypto = require("node:crypto");
const { getDb } = require("../db/connection");
const { hashPassword } = require("../lib/passwords");

function slugify(text) {
  return String(text || "")
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

// GET /api/register/code?name=... or ?code=...
router.get("/code", async (req, res) => {
  try {
    const { name, code } = req.query;
    const db = getDb();

    if (name) {
      const suggestion = slugify(name).slice(0, 30);
      return res.json({ suggestion });
    }

    if (code) {
      const clean = slugify(code);
      const existing = await db.prepare("SELECT id FROM restaurants WHERE slug = ? OR id = ?").bind(clean, clean).first();
      return res.json({
        available: !existing,
        reason: existing ? "That restaurant code is already in use." : undefined
      });
    }

    return res.status(400).json({ error: "Provide either name or code query parameter." });
  } catch (err) {
    return res.status(500).json({ error: "Failed to check code." });
  }
});

// POST /api/register
router.post("/", async (req, res) => {
  try {
    const {
      ownerName,
      email,
      phone,
      password,
      restaurantName,
      restaurantCode,
      address,
      city,
      planChoice
    } = req.body || {};

    if (!ownerName || !email || !password || !restaurantName) {
      return res.status(400).json({ error: "Owner name, email, password, and restaurant name are required." });
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const db = getDb();

    // Check if account already exists
    const existing = await db.prepare("SELECT id FROM accounts WHERE LOWER(email) = ?").bind(cleanEmail).first();
    if (existing) {
      return res.status(409).json({ error: "An account with this email already exists. Please log in." });
    }

    const id = "req_" + crypto.randomBytes(8).toString("hex");
    const code = slugify(restaurantCode || restaurantName);
    const passwordHash = await hashPassword(password);
    const now = new Date().toISOString();

    await db
      .prepare(
        `INSERT INTO registration_requests (
          id, email, password_hash, owner_name, phone, restaurant_name, restaurant_code,
          address, city, status, plan_choice, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?)`
      )
      .bind(
        id,
        cleanEmail,
        passwordHash,
        String(ownerName).trim(),
        phone || "",
        String(restaurantName).trim(),
        code,
        address || "",
        city || "",
        planChoice || "starter",
        now,
        now
      )
      .run();

    return res.status(201).json({
      ok: true,
      requestId: id,
      message: "Registration submitted successfully. Your restaurant account will be approved shortly."
    });
  } catch (err) {
    console.error("[POST /register error]", err);
    return res.status(500).json({ error: "Registration failed." });
  }
});

module.exports = router;
