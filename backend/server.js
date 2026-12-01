require("dotenv").config();
const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const { runMigrations } = require("./src/db/migrate");
const { isMysqlConfigured, getPool } = require("./src/db/connection");

const app = express();
const PORT = process.env.PORT || 8080;

// Middleware
app.use(
  cors({
    origin: (origin, callback) => {
      // Allow all origins (mobile apps send undefined origin or file://)
      callback(null, true);
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "x-auth-token", "x-client"]
  })
);

app.use(
  express.json({
    limit: "10mb",
    verify: (req, _res, buf) => {
      // Preserve raw UTF-8 body for Razorpay webhook HMAC verification
      req.rawBody = buf.toString("utf8");
    }
  })
);
app.use(express.urlencoded({ extended: true, limit: "10mb" }));
app.use(cookieParser());

// Request logging in development
if (process.env.NODE_ENV !== "production") {
  app.use((req, res, next) => {
    console.log(`[${req.method}] ${req.url}`);
    next();
  });
}

// Health check endpoints
app.get("/", (req, res) => {
  res.json({
    status: "ok",
    service: "Table Secret Backend API",
    version: "1.0.0",
    docs: "/api",
    timestamp: new Date().toISOString()
  });
});

app.get("/health", async (req, res) => {
  let dbStatus = "not_configured";
  if (isMysqlConfigured()) {
    try {
      const pool = getPool();
      await pool.query("SELECT 1");
      dbStatus = "connected";
    } catch (err) {
      dbStatus = "error: " + err.message;
    }
  }

  res.json({
    status: dbStatus === "connected" || dbStatus === "not_configured" ? "healthy" : "unhealthy",
    database: dbStatus,
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString()
  });
});

// API Routes
app.use("/api/auth", require("./src/routes/auth"));
app.use("/api/menu", require("./src/routes/menu"));
app.use("/api/orders", require("./src/routes/orders"));
app.use("/api/order-status", require("./src/routes/orders"));
app.use("/api/service-requests", require("./src/routes/service-requests"));
app.use("/api/restaurants", require("./src/routes/restaurants"));
app.use("/api/waiters", require("./src/routes/waiters"));
app.use("/api/managers", require("./src/routes/managers"));
app.use("/api/manager-proposals", require("./src/routes/manager-proposals"));
app.use("/api/reviews", require("./src/routes/reviews"));
app.use("/api/sales", require("./src/routes/sales"));
app.use("/api/dish-insights", require("./src/routes/dish-insights"));
app.use("/api/dish-performance", require("./src/routes/dish-insights"));
app.use("/api/plans", require("./src/routes/plans"));
app.use("/api/subscription", require("./src/routes/plans"));
app.use("/api/payments", require("./src/routes/payments"));
app.use("/api/support", require("./src/routes/support"));
app.use("/api/app-controls", require("./src/routes/app-controls"));
app.use("/api/app-config", require("./src/routes/app-controls"));
app.use("/api/push-tokens", require("./src/routes/push-tokens"));
app.use("/api/guest", require("./src/routes/guest"));
app.use("/api/register", require("./src/routes/register"));
app.use("/api/email", require("./src/routes/email"));
app.use("/api/usernames", require("./src/routes/usernames"));

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    error: `Endpoint not found: ${req.method} ${req.originalUrl}`
  });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error("[Unhandled Error]", err);
  res.status(500).json({
    error: process.env.NODE_ENV === "production" ? "Internal server error" : err.message
  });
});

process.on("unhandledRejection", (reason, promise) => {
  console.error("[Unhandled Rejection at Promise]:", reason);
});

process.on("uncaughtException", (err) => {
  console.error("[Uncaught Exception]:", err);
});

// Start Server
async function onServerStarted() {
  console.log(`===============================================`);
  console.log(`Table Secret Backend running on port ${PORT}`);
  console.log(`Environment: ${process.env.NODE_ENV || "development"}`);
  console.log(`Node version: ${process.version}`);
  console.log(`===============================================`);

  if (isMysqlConfigured()) {
    try {
      await runMigrations();
    } catch (e) {
      console.error("[Auto-migration error]", e.message);
    }
  } else {
    console.log("[Info] MySQL environment variables not set. Configure .env to connect to Hostinger MySQL.");
  }
}

try {
  const server = app.listen(PORT, onServerStarted);
  server.on("error", (err) => {
    console.error("[Server Error]", err);
  });
} catch (err) {
  console.error("[Startup Error]", err);
}

module.exports = app;
