import { isHttpsRequest, isOriginAllowed } from "../utils/clientUrl.js";

function sanitizeObjectInPlace(value, depth = 0) {
  if (!value || typeof value !== "object" || depth > 8) return value;

  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i += 1) {
      sanitizeObjectInPlace(value[i], depth + 1);
    }
    return value;
  }

  for (const key of Object.keys(value)) {
    if (key.startsWith("$") || key === "__proto__" || key === "constructor") {
      delete value[key];
      continue;
    }
    sanitizeObjectInPlace(value[key], depth + 1);
  }
  return value;
}

export function securityHeaders(req, res, next) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=()"
  );
  res.setHeader("Cross-Origin-Opener-Policy", "same-origin-allow-popups");
  if (process.env.NODE_ENV === "production" && isHttpsRequest(req)) {
    res.setHeader(
      "Strict-Transport-Security",
      "max-age=31536000; includeSubDomains"
    );
  }
  next();
}

export function sanitizeNoSqlPayload(req, _res, next) {
  if (req.body && typeof req.body === "object") {
    sanitizeObjectInPlace(req.body);
  }
  if (req.params && typeof req.params === "object") {
    sanitizeObjectInPlace(req.params);
  }
  if (req.query && typeof req.query === "object") {
    sanitizeObjectInPlace(req.query);
  }
  next();
}

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/**
 * Mitigates cross-site request forgery for cookie-authenticated mutations when Origin
 * or Referer headers are supplied by a browser. Exempts HMAC-signed payment webhooks.
 */
export function createCsrfOriginGuard(allowedOrigins = []) {
  const normalizedAllowed = allowedOrigins
    .map((s) => String(s || "").trim().replace(/\/+$/, ""))
    .filter(Boolean);
  return function csrfOriginGuard(req, res, next) {
    if (!MUTATING_METHODS.has(req.method)) return next();
    if (req.path === "/api/payments/razorpay/webhook") return next();
    if (normalizedAllowed.length === 0) return next();

    const originHeader = req.headers.origin;
    const refererHeader = req.headers.referer;
    let sourceOrigin = null;

    if (originHeader) {
      sourceOrigin = String(originHeader).trim();
    } else if (refererHeader) {
      try {
        sourceOrigin = new URL(refererHeader).origin;
      } catch {
        sourceOrigin = null;
      }
    }

    // Only validate when a browser Origin/Referer is present
    if (sourceOrigin && !isOriginAllowed(sourceOrigin, normalizedAllowed)) {
      return res.status(403).json({
        success: false,
        code: "FORBIDDEN",
        message: "Cross-origin request rejected.",
        requestId: req.requestId || undefined,
      });
    }

    return next();
  };
}
