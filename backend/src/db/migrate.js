const fs = require("node:fs");
const path = require("node:path");
const { getPool, isMysqlConfigured } = require("./connection");
const { hashPassword } = require("../lib/passwords");

async function runMigrations() {
  if (!isMysqlConfigured()) {
    console.log("[Migration] MySQL is not configured. Skipping migrations.");
    return false;
  }

  const pool = getPool();
  if (!pool) return false;

  console.log("[Migration] Checking database tables and running schema migrations...");
  const schemaPath = path.join(__dirname, "schema.sql");
  if (!fs.existsSync(schemaPath)) {
    console.error("[Migration] Schema file not found at", schemaPath);
    return false;
  }

  const schemaContent = fs.readFileSync(schemaPath, "utf-8");
  
  // Clean comments and split into distinct SQL statements
  const statements = schemaContent
    .split(/;\s*[\r\n]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0 && !s.startsWith("--") && !s.startsWith("/*"));

  let connection;
  try {
    connection = await pool.getConnection();
    for (const sql of statements) {
      if (sql.trim()) {
        await connection.query(sql);
      }
    }
    console.log(`[Migration] Successfully executed ${statements.length} schema statements.`);

    // Upgrade existing payments table if created before paid_at/provider_ref index were added
    for (const alterSql of [
      "ALTER TABLE payments ADD COLUMN paid_at VARCHAR(40) NULL",
      "CREATE UNIQUE INDEX idx_payments_ref ON payments (provider_ref)"
    ]) {
      try {
        await connection.query(alterSql);
      } catch {
        // Column or index already exists
      }
    }

    // Seed default Super Admin if configured in .env and not already present
    const adminEmail = (process.env.ADMIN_EMAIL || process.env.DEV_ADMIN_EMAIL || "").trim().toLowerCase();
    const adminPassword = process.env.ADMIN_PASSWORD || process.env.DEV_ADMIN_PASSWORD || "";

    if (adminEmail && adminPassword) {
      const [existing] = await connection.query(
        "SELECT id FROM accounts WHERE LOWER(email) = ?",
        [adminEmail]
      );
      if (Array.isArray(existing) && existing.length === 0) {
        const passwordHash = await hashPassword(adminPassword);
        const now = new Date().toISOString();
        await connection.query(
          `INSERT INTO accounts (id, email, password_hash, name, role, restaurant_id, status, must_change_password, session_version, created_at, updated_at)
           VALUES (?, ?, ?, ?, 'super_admin', NULL, 'active', 0, 1, ?, ?)`,
          ["acc_super_admin", adminEmail, passwordHash, "Super Admin", now, now]
        );
        // Also ensure present in members table
        await connection.query(
          "INSERT IGNORE INTO members (email) VALUES (?)",
          [adminEmail]
        );
        console.log(`[Migration] Seeded Super Admin account: ${adminEmail}`);
      }
    }

    return true;
  } catch (err) {
    console.error("[Migration Error]", err.message);
    return false;
  } finally {
    if (connection) connection.release();
  }
}

module.exports = { runMigrations };
