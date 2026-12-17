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

export function securityHeaders(_req, res, next) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=()"
  );
  res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
  if (process.env.NODE_ENV === "production") {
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
