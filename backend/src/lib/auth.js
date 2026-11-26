const crypto = require("node:crypto");
const { getDb } = require("../db/connection");
const { verifyPassword } = require("./passwords");
const { rateLimit, clearRateLimit } = require("./rate-limit");

const AUTH_COOKIE_NAME = "ts_session";
const SESSION_SECRET = process.env.SESSION_SECRET || "table-secret-jwt-default-session-secret-change-in-production";

function signPayload(dataStr) {
  return crypto.createHmac("sha256", SESSION_SECRET).update(dataStr).digest("base64url");
}

function encodeSession(user) {
  const payload = {
    userId: user.userId,
    email: user.email,
    displayName: user.displayName,
    role: user.role,
    restaurantId: user.restaurantId || null,
    mustChangePassword: Boolean(user.mustChangePassword),
    sv: user.sessionVersion || 1,
    iat: Date.now(),
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000 // 7 days
  };

  const payloadB64 = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = signPayload(payloadB64);
  return `${payloadB64}.${signature}`;
}

function decodeSession(token) {
  try {
    if (!token || typeof token !== "string") return null;
    const parts = token.split(".");
    if (parts.length !== 2) return null;

    const [payloadB64, sig] = parts;
    if (!payloadB64 || !sig) return null;

    const expectedSig = signPayload(payloadB64);
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }

    const raw = Buffer.from(payloadB64, "base64url").toString("utf-8");
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.email || typeof parsed.email !== "string") return null;
    if (parsed.exp && parsed.exp < Date.now()) return null;

    return {
      userId: parsed.userId || parsed.email,
      email: parsed.email.toLowerCase(),
      displayName: parsed.displayName || parsed.email,
      role: parsed.role === "super_admin" ? "super_admin" : parsed.role === "admin" ? "admin" : "waiter",
      restaurantId: parsed.restaurantId || undefined,
      mustChangePassword: Boolean(parsed.mustChangePassword),
      sessionVersion: parsed.sv || 1,
      sv: parsed.sv || 1
    };
  } catch {
    return null;
  }
}

async function authenticate(email, pass, clientIp = "unknown") {
  const normalizedEmail = email.trim().toLowerCase();

  // Rate limiting check
  const check = await rateLimit(`login:${clientIp}:${normalizedEmail}`, 10, 15 * 60 * 1000);
  if (!check.allowed) {
    return {
      user: null,
      error: `Too many login attempts. Please try again in ${Math.ceil(check.resetInSeconds / 60)} minutes.`,
      rateLimited: true
    };
  }

  try {
    const db = getDb();
    const row = await db
      .prepare("SELECT id, email, password_hash, role, name, restaurant_id, status, must_change_password, session_version FROM accounts WHERE LOWER(email) = ?")
      .bind(normalizedEmail)
      .first();

    if (row) {
      const isValid = await verifyPassword(pass, row.password_hash);
      if (isValid) {
        if (row.status === "suspended") {
          return { user: null, error: "This account has been suspended. Please contact your administrator." };
        }
        await clearRateLimit(`login:${clientIp}:${normalizedEmail}`);
        return {
          user: {
            userId: row.id || row.email,
            email: row.email,
            displayName: row.name || row.email,
            role: row.role === "super_admin" ? "super_admin" : row.role === "admin" ? "admin" : "waiter",
            restaurantId: row.restaurant_id || undefined,
            mustChangePassword: row.must_change_password === 1,
            sessionVersion: row.session_version || 1
          }
        };
      }
    }

    // Check registration requests pending
    try {
      const pending = await db
        .prepare("SELECT password_hash, status FROM registration_requests WHERE LOWER(email) = ? ORDER BY created_at DESC")
        .bind(normalizedEmail)
        .first();

      if (pending && (await verifyPassword(pass, pending.password_hash))) {
        if (pending.status === "pending") {
          return { user: null, error: "Your restaurant request is under review. We will approve it soon." };
        }
        if (pending.status === "rejected") {
          return { user: null, error: "Your restaurant request was not approved. Please contact Table Secret support." };
        }
      }
    } catch {}

    return { user: null, error: "Invalid email or password." };
  } catch (err) {
    console.error("[Authenticate error]", err);
    throw err;
  }
}

async function resolveAuth(req) {
  try {
    let token = "";
    const bearer = req.headers.authorization || "";
    if (/^Bearer\s+/i.test(bearer)) {
      token = bearer.replace(/^Bearer\s+/i, "").trim();
    } else if (req.headers["x-auth-token"]) {
      token = String(req.headers["x-auth-token"]).trim();
    } else if (req.cookies && req.cookies[AUTH_COOKIE_NAME]) {
      token = req.cookies[AUTH_COOKIE_NAME];
    }

    if (!token) return { user: null, reason: "none" };
    const session = decodeSession(token);
    if (!session) return { user: null, reason: "invalid" };

    const db = getDb();
    const dbRow = await db
      .prepare("SELECT id, role, restaurant_id, status, must_change_password, session_version, name FROM accounts WHERE LOWER(email) = ?")
      .bind(session.email.toLowerCase())
      .first();

    if (!dbRow) return { user: null, reason: "removed" };
    if (dbRow.status === "suspended") return { user: null, reason: "suspended" };
    if ((dbRow.session_version || 1) !== (session.sv || 1)) return { user: null, reason: "revoked" };

    return {
      user: {
        userId: dbRow.id,
        email: session.email,
        displayName: dbRow.name || session.email,
        role: dbRow.role === "super_admin" ? "super_admin" : dbRow.role === "admin" ? "admin" : "waiter",
        restaurantId: dbRow.restaurant_id || undefined,
        mustChangePassword: dbRow.must_change_password === 1,
        sessionVersion: dbRow.session_version || 1
      },
      reason: "none"
    };
  } catch (err) {
    return { user: null, reason: "unavailable" };
  }
}

/**
 * Express middleware to enforce authentication
 */
function requireAuth(allowedRoles = []) {
  return async (req, res, next) => {
    const { user, reason } = await resolveAuth(req);
    if (!user) {
      return res.status(401).json({
        error: reason === "suspended" ? "Your account is suspended." : "Please sign in.",
        code: reason
      });
    }

    if (allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
      return res.status(403).json({
        error: "You do not have permission to access this resource.",
        code: "forbidden"
      });
    }

    req.user = user;
    next();
  };
}

module.exports = {
  AUTH_COOKIE_NAME,
  encodeSession,
  decodeSession,
  authenticate,
  resolveAuth,
  requireAuth
};
