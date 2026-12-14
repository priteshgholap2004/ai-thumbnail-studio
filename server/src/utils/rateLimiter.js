import RateLimit from "../models/RateLimit.model.js";
import { AppError } from "./AppError.js";
import { ERROR_CODES } from "./errorCodes.js";

/**
 * Atomically increments and checks a MongoDB-backed persistent rate limit bucket.
 */
export async function consumeRateLimit({
  key,
  limit,
  windowMs,
  errorMessage = "Too many requests. Please try again later.",
  errorCode = ERROR_CODES.RATE_LIMITED,
}) {
  const now = new Date();
  const nextReset = new Date(now.getTime() + windowMs);

  // If existing bucket is expired, reset it atomically
  await RateLimit.updateOne(
    { key, resetAt: { $lte: now } },
    { $set: { count: 0, resetAt: nextReset } }
  );

  let record;
  try {
    record = await RateLimit.findOneAndUpdate(
      { key },
      {
        $inc: { count: 1 },
        $setOnInsert: { resetAt: nextReset },
      },
      {
        new: true,
        upsert: true,
      }
    );
  } catch (err) {
    // Handle concurrent upsert race cleanly
    if (err?.code === 11000) {
      record = await RateLimit.findOneAndUpdate(
        { key },
        { $inc: { count: 1 } },
        { new: true }
      );
    } else {
      throw err;
    }
  }

  if (record && record.count > limit) {
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((record.resetAt.getTime() - now.getTime()) / 1000)
    );
    throw new AppError(429, errorCode, errorMessage, {
      details: { retryAfterSeconds },
    });
  }

  return record;
}

export function getClientIp(req) {
  const forwarded = req.headers?.["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim()) {
    return forwarded.split(",")[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || "unknown";
}
