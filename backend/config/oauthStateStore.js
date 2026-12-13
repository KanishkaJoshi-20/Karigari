import crypto from "node:crypto";

const DEFAULT_COOKIE_NAME = "karigari_oauth_state";
const STATE_TTL_MS = 10 * 60 * 1000;

function readCookieFromHeader(cookieHeader, name) {
  if (typeof cookieHeader !== "string" || !cookieHeader) return null;
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) {
      try {
        return decodeURIComponent(part.slice(idx + 1).trim());
      } catch {
        return null;
      }
    }
  }
  return null;
}

function timingSafeEqualStr(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Stateless HMAC-signed HttpOnly cookie store for OAuth2 CSRF state verification.
 * Eliminates server-side MemoryStore while working across multi-instance deployments.
 */
export function createOAuthStateStore({
  cookieName = DEFAULT_COOKIE_NAME,
  ttlMs = STATE_TTL_MS,
  getSecret = () => process.env.SESSION_SECRET,
} = {}) {
  const cookieOptions = () => ({
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/auth/google",
  });

  return {
    store(req, callback) {
      const secret = getSecret();
      if (!secret) {
        return callback(new Error("SESSION_SECRET is required for OAuth state protection."));
      }
      if (!req?.res?.cookie) {
        return callback(new Error("Response cookie helper is required to store OAuth state."));
      }
      const state = crypto.randomBytes(24).toString("base64url");
      const payload = Buffer.from(
        JSON.stringify({ state, exp: Date.now() + ttlMs }),
        "utf8"
      ).toString("base64url");
      const sig = crypto.createHmac("sha256", secret).update(payload).digest("base64url");
      req.res.cookie(cookieName, `${payload}.${sig}`, {
        ...cookieOptions(),
        maxAge: ttlMs,
      });
      return callback(null, state);
    },

    verify(req, providedState, callback) {
      if (req?.res?.clearCookie) {
        req.res.clearCookie(cookieName, cookieOptions());
      }
      const secret = getSecret();
      if (!secret || typeof providedState !== "string" || !providedState) {
        return callback(null, false, { message: "Unable to verify authorization request state." });
      }
      const rawCookie =
        req?.cookies?.[cookieName] || readCookieFromHeader(req?.headers?.cookie, cookieName);
      if (typeof rawCookie !== "string") {
        return callback(null, false, { message: "Unable to verify authorization request state." });
      }
      const dotIdx = rawCookie.indexOf(".");
      if (dotIdx <= 0 || dotIdx === rawCookie.length - 1) {
        return callback(null, false, { message: "Invalid authorization request state." });
      }
      const payload = rawCookie.slice(0, dotIdx);
      const sig = rawCookie.slice(dotIdx + 1);
      const expectedSig = crypto.createHmac("sha256", secret).update(payload).digest("base64url");
      if (!timingSafeEqualStr(sig, expectedSig)) {
        return callback(null, false, { message: "Invalid authorization request state." });
      }
      let parsed;
      try {
        parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
      } catch {
        return callback(null, false, { message: "Invalid authorization request state." });
      }
      if (!parsed?.state || typeof parsed.exp !== "number" || Date.now() > parsed.exp) {
        return callback(null, false, { message: "Expired authorization request state." });
      }
      if (!timingSafeEqualStr(parsed.state, providedState)) {
        return callback(null, false, { message: "Invalid authorization request state." });
      }
      return callback(null, true);
    },
  };
}
