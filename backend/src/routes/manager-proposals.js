const express = require("express");
const router = express.Router();
const crypto = require("node:crypto");
const { getDb } = require("../db/connection");
const { resolveAuth } = require("../lib/auth");

// GET /api/manager-proposals
router.get("/", async (req, res) => {
  try {
    const { user } = await resolveAuth(req);
    if (!user) return res.status(401).json({ error: "Unauthorized." });

    const db = getDb();
    let query = "SELECT * FROM manager_proposals";
    let params = [];

    if (user.role !== "super_admin") {
      query += " WHERE restaurant_id = ?";
      params.push(user.restaurantId);
    }

    query += " ORDER BY created_at DESC";
    const { results } = await db.prepare(query).bind(...params).all();

    return res.json({ proposals: results || [] });
  } catch (err) {
    return res.status(500).json({ error: "Failed to fetch proposals." });
  }
});

// POST /api/manager-proposals
router.post("/", async (req, res) => {
  try {
    const { user } = await resolveAuth(req);
    if (!user) return res.status(401).json({ error: "Unauthorized." });

    const { action, name, username, contactEmail, phone, note, proposalId } = req.body || {};
    const db = getDb();
    const now = new Date().toISOString();

    if (action === "propose") {
      if (!name || !username || !contactEmail) {
        return res.status(400).json({ error: "Name, username, and contactEmail are required." });
      }

      const id = "mp_" + crypto.randomBytes(8).toString("hex");
      await db
        .prepare(
          `INSERT INTO manager_proposals (id, restaurant_id, proposed_by, proposer_name, name, username, contact_email, phone, status, note, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)`
        )
        .bind(
          id,
          user.restaurantId || "pending",
          user.email,
          user.displayName,
          name,
          username,
          contactEmail.toLowerCase(),
          phone || null,
          note || null,
          now
        )
        .run();

      return res.status(201).json({ ok: true, id });
    }

    if (action === "approve" || action === "reject") {
      if (user.role !== "super_admin") {
        return res.status(403).json({ error: "Only Super Admins can review proposals." });
      }

      await db
        .prepare("UPDATE manager_proposals SET status = ?, reviewed_at = ?, reviewed_by = ? WHERE id = ?")
        .bind(action === "approve" ? "approved" : "rejected", now, user.email, proposalId)
        .run();

      return res.json({ ok: true });
    }

    return res.status(400).json({ error: "Invalid action." });
  } catch (err) {
    return res.status(500).json({ error: "Proposal action failed." });
  }
});

module.exports = router;
