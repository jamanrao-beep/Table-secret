const express = require("express");
const router = express.Router();
const { getDb } = require("../db/connection");
const { resolveAuth } = require("../lib/auth");

// GET /api/app-controls
router.get("/", async (req, res) => {
  try {
    const scope = req.query.scope || "global";
    const db = getDb();
    const row = await db.prepare("SELECT data FROM app_controls WHERE scope = ?").bind(scope).first();

    return res.json({
      scope,
      data: row && row.data ? JSON.parse(row.data) : {}
    });
  } catch (err) {
    return res.status(500).json({ error: "Failed to fetch app controls." });
  }
});

// POST /api/app-controls
router.post("/", async (req, res) => {
  try {
    const { user } = await resolveAuth(req);
    if (!user || user.role !== "super_admin") {
      return res.status(403).json({ error: "Super Admin required." });
    }

    const { scope = "global", data } = req.body || {};
    const db = getDb();
    const now = new Date().toISOString();

    await db
      .prepare(
        `REPLACE INTO app_controls (scope, data, updated_at, updated_by)
         VALUES (?, ?, ?, ?)`
      )
      .bind(scope, JSON.stringify(data || {}), now, user.displayName)
      .run();

    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ error: "Failed to save app controls." });
  }
});

module.exports = router;
