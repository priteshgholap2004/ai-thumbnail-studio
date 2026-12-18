const LOCAL_DEV_ORIGINS = [
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "http://[::1]:5173",
];

const LOCALHOST_ORIGIN_RE = /^http:\/\/(localhost|127\.0\.0\.1|\[::1\]):\d+$/i;

function stripTrailingSlash(url) {
  return String(url || "").trim().replace(/\/+$/, "");
}

export function isLocalDevOrigin(origin) {
  return LOCALHOST_ORIGIN_RE.test(stripTrailingSlash(origin));
}

export function isOriginAllowed(origin, allowedOrigins = []) {
  const normalized = stripTrailingSlash(origin);
  if (!normalized) return true;
  if (process.env.NODE_ENV !== "production" && isLocalDevOrigin(normalized)) {
    return true;
  }
  if (allowedOrigins.length === 0) return true;
  return allowedOrigins.includes(normalized);
}

export function isHttpsRequest(req) {
  if (!req) return false;
  if (req.secure) return true;
  const proto = String(req.headers?.["x-forwarded-proto"] || "")
    .split(",")[0]
    .trim()
    .toLowerCase();
  return proto === "https";
}

export function getAuthCookieOptions(req, { includeMaxAge = true } = {}) {
  const https = isHttpsRequest(req);
  const options = {
    httpOnly: true,
    secure: https,
    sameSite: https ? "none" : "lax",
  };
  if (includeMaxAge) {
    options.maxAge = 7 * 24 * 60 * 60 * 1000;
  }
  return options;
}

export function getAllowedClientOrigins() {
  const configured = String(process.env.CLIENT_URL || "")
    .split(",")
    .map(stripTrailingSlash)
    .filter(Boolean);

  if (process.env.NODE_ENV === "production") {
    return configured;
  }

  return Array.from(new Set([...configured, ...LOCAL_DEV_ORIGINS]));
}

export function resolvePrimaryClientUrl(req = null) {
  const configured = String(process.env.CLIENT_URL || "")
    .split(",")
    .map(stripTrailingSlash)
    .filter(Boolean);

  const allowed = new Set([...configured, ...LOCAL_DEV_ORIGINS]);
  const requestOrigin = stripTrailingSlash(req?.headers?.origin);
  if (requestOrigin && allowed.has(requestOrigin)) {
    return requestOrigin;
  }

  const httpsOrigin = configured.find((origin) => origin.startsWith("https://"));
  if (httpsOrigin) return httpsOrigin;
  if (configured.length > 0) return configured[0];
  return "https://pngstudios.vercel.app";
}
