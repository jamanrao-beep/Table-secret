const { getPool, isMysqlConfigured } = require("../db/connection");

const memoryCache = new Map();

/**
 * DB backed rate limit with in-memory fallback
 */
async function rateLimit(key, maxHits = 20, windowMs = 15 * 60 * 1000) {
  const now = Date.now();
  const resetAt = now + windowMs;

  if (isMysqlConfigured()) {
    try {
      const pool = getPool();
      const [rows] = await pool.query(
        "SELECT hits, reset_at FROM rate_limits WHERE rl_key = ?",
        [key]
      );

      if (rows && rows.length > 0) {
        const row = rows[0];
        if (Number(row.reset_at) > now) {
          if (row.hits >= maxHits) {
            return {
              allowed: false,
              resetInSeconds: Math.ceil((Number(row.reset_at) - now) / 1000)
            };
          }
          await pool.query(
            "UPDATE rate_limits SET hits = hits + 1 WHERE rl_key = ?",
            [key]
          );
          return { allowed: true, resetInSeconds: Math.ceil((Number(row.reset_at) - now) / 1000) };
        }
      }

      await pool.query(
        "REPLACE INTO rate_limits (rl_key, hits, reset_at) VALUES (?, 1, ?)",
        [key, resetAt]
      );
      return { allowed: true, resetInSeconds: Math.ceil(windowMs / 1000) };
    } catch (e) {
      // In case of DB error, fallback to memory
    }
  }

  // Memory fallback
  const entry = memoryCache.get(key);
  if (entry && entry.resetAt > now) {
    if (entry.hits >= maxHits) {
      return { allowed: false, resetInSeconds: Math.ceil((entry.resetAt - now) / 1000) };
    }
    entry.hits += 1;
    return { allowed: true, resetInSeconds: Math.ceil((entry.resetAt - now) / 1000) };
  }

  memoryCache.set(key, { hits: 1, resetAt });
  return { allowed: true, resetInSeconds: Math.ceil(windowMs / 1000) };
}

async function clearRateLimit(key) {
  if (isMysqlConfigured()) {
    try {
      const pool = getPool();
      await pool.query("DELETE FROM rate_limits WHERE rl_key = ?", [key]);
    } catch {}
  }
  memoryCache.delete(key);
}

module.exports = {
  rateLimit,
  clearRateLimit
};
