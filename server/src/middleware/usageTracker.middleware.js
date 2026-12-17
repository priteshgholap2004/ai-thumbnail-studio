import mongoose from "mongoose";
import ApiUsageLog from "../models/ApiUsageLog.model.js";

function resolveCategory(path) {
  if (path.startsWith("/api/auth")) return "auth";
  if (path.startsWith("/api/users")) return "user";
  if (path.startsWith("/api/thumbnails")) return "thumbnail";
  if (path.startsWith("/api/creator")) return "creator";
  if (path.startsWith("/api/planner")) return "planner";
  if (path.startsWith("/api/admin")) return "admin";
  return "other";
}

function normalizeRoutePath(rawUrl) {
  const clean = String(rawUrl || "/").split("?")[0];
  return clean.replace(/\/[a-f0-9]{24}(?=\/|$)/gi, "/:id");
}

export default function usageTracker(req, res, next) {
  const start = Date.now();
  const normalizedPath = normalizeRoutePath(req.originalUrl || req.url);

  if (!normalizedPath.startsWith("/api/")) {
    return next();
  }

  res.on("finish", () => {
    const canPersist =
      mongoose.connection?.readyState === 1 ||
      typeof ApiUsageLog.create === "function";

    if (!canPersist) return;

    // Avoid buffering against an unconnected real Mongoose instance during unit tests
    if (
      mongoose.connection?.readyState !== 1 &&
      ApiUsageLog.create === mongoose.Model.create
    ) {
      return;
    }

    const durationMs = Math.max(0, Date.now() - start);
    ApiUsageLog.create({
      requestId: req.requestId || null,
      user: req.user?.userId || null,
      method: req.method,
      path: normalizedPath,
      category: resolveCategory(normalizedPath),
      statusCode: res.statusCode,
      durationMs,
      errorCode: res.locals?.errorCode || null,
    }).catch(() => {});
  });

  return next();
}
