const mysql = require("mysql2/promise");
const fs = require("node:fs");
const path = require("node:path");

let poolInstance = null;

function isMysqlConfigured() {
  return Boolean(
    process.env.MYSQL_HOST &&
    process.env.MYSQL_USER &&
    process.env.MYSQL_PASSWORD &&
    process.env.MYSQL_DATABASE
  );
}

function getPool() {
  if (poolInstance) return poolInstance;

  if (!isMysqlConfigured()) {
    console.warn("[Database] MySQL environment variables not fully configured. Please set MYSQL_HOST, MYSQL_USER, MYSQL_PASSWORD, MYSQL_DATABASE.");
    return null;
  }

  const sslConfig = process.env.MYSQL_SSL === "true" 
    ? { rejectUnauthorized: false } 
    : false;

  const rawHost = process.env.MYSQL_HOST || "127.0.0.1";
  // On Hostinger, scripts running locally on the same account connect via 127.0.0.1 or localhost.
  const host = (rawHost === "srv839.hstgr.io" || rawHost.includes(".hstgr.io"))
    ? "127.0.0.1"
    : rawHost;

  poolInstance = mysql.createPool({
    host,
    port: Number(process.env.MYSQL_PORT || 3306),
    user: process.env.MYSQL_USER,
    password: process.env.MYSQL_PASSWORD,
    database: process.env.MYSQL_DATABASE,
    waitForConnections: true,
    connectionLimit: Number(process.env.MYSQL_CONNECTION_LIMIT || 10),
    maxIdle: 5,
    idleTimeout: 60000,
    connectTimeout: 8000,
    queueLimit: 0,
    enableKeepAlive: true,
    keepAliveInitialDelay: 10000,
    decimalNumbers: true,
    ssl: sslConfig
  });

  return poolInstance;
}

/**
 * Normalizes common SQLite/D1 syntax to MySQL syntax
 */
function translateSql(sql) {
  let s = sql;
  s = s.replace(/INSERT\s+OR\s+IGNORE\s+INTO/gi, "INSERT IGNORE INTO");
  s = s.replace(/INSERT\s+OR\s+REPLACE\s+INTO/gi, "REPLACE INTO");
  s = s.replace(/ON\s+CONFLICT\s*\([^)]*\)\s*DO\s+UPDATE\s+SET/gi, "ON DUPLICATE KEY UPDATE");
  s = s.replace(/excluded\.([a-zA-Z0-9_]+)/gi, "VALUES($1)");
  return s;
}

function getDb() {
  const pool = getPool();
  if (!pool) {
    throw new Error("MySQL database is not connected. Check your .env file credentials.");
  }

  return {
    prepare(queryStr) {
      let boundParams = [];
      const translatedSql = translateSql(queryStr);

      return {
        bind(...params) {
          boundParams = params.map((p) => (p === undefined ? null : p));
          return this;
        },
        async first(col) {
          try {
            const [rows] = await pool.query(translatedSql, boundParams);
            if (!Array.isArray(rows) || rows.length === 0) return null;
            const row = rows[0];
            if (!row) return null;
            if (col) return row[col] ?? null;
            return row;
          } catch (err) {
            console.error("[db.first error]", err.message, "SQL:", translatedSql);
            throw err;
          }
        },
        async all() {
          try {
            const [rows] = await pool.query(translatedSql, boundParams);
            return {
              results: Array.isArray(rows) ? rows : [],
              meta: { changes: 0 }
            };
          } catch (err) {
            console.error("[db.all error]", err.message, "SQL:", translatedSql);
            throw err;
          }
        },
        async run() {
          try {
            const [result] = await pool.query(translatedSql, boundParams);
            const affectedRows = Number(result?.affectedRows || 0);
            return { meta: { changes: affectedRows, insertId: result?.insertId } };
          } catch (err) {
            console.error("[db.run error]", err.message, "SQL:", translatedSql);
            throw err;
          }
        }
      };
    },
    async query(sql, params = []) {
      const translated = translateSql(sql);
      const [rows, fields] = await pool.query(translated, params);
      return [rows, fields];
    },
    async exec(sql) {
      const statements = sql
        .split(/;\s*$/m)
        .map((s) => s.trim())
        .filter((s) => s.length > 0);

      for (const stmt of statements) {
        await pool.query(translateSql(stmt));
      }
      return { count: statements.length };
    }
  };
}

module.exports = {
  isMysqlConfigured,
  getPool,
  getDb,
  db: getDb,
  translateSql
};
