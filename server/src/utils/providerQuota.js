import { consumeRateLimit, getClientIp } from "./rateLimiter.js";
import { ERROR_CODES } from "./errorCodes.js";

const FIFTEEN_MIN_MS = 15 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export async function enforceThumbnailQuota(req) {
  const userId = String(req.user.userId);
  const ip = getClientIp(req);

  const limit15m = Number(process.env.AI_THUMBNAIL_LIMIT_15M) || 10;
  const limitDaily = Number(process.env.AI_THUMBNAIL_LIMIT_DAILY) || 30;
  const global15m = Number(process.env.AI_THUMBNAIL_GLOBAL_15M) || 120;
  const globalDaily = Number(process.env.AI_THUMBNAIL_GLOBAL_DAILY) || 400;

  await consumeRateLimit({
    key: "quota:thumb:15m:global",
    limit: global15m,
    windowMs: FIFTEEN_MIN_MS,
    errorCode: ERROR_CODES.AI_QUOTA_EXCEEDED,
    errorMessage:
      "Free image generation capacity is temporarily busy. Please try again in a few minutes.",
  });

  await consumeRateLimit({
    key: "quota:thumb:day:global",
    limit: globalDaily,
    windowMs: DAY_MS,
    errorCode: ERROR_CODES.AI_QUOTA_EXCEEDED,
    errorMessage:
      "Daily free-tier image quota has been reached. Please try again tomorrow.",
  });

  await consumeRateLimit({
    key: `quota:thumb:15m:user:${userId}`,
    limit: limit15m,
    windowMs: FIFTEEN_MIN_MS,
    errorCode: ERROR_CODES.RATE_LIMITED,
    errorMessage:
      "Thumbnail generation rate limit reached. Please wait a few minutes before generating another thumbnail.",
  });

  await consumeRateLimit({
    key: `quota:thumb:day:user:${userId}`,
    limit: limitDaily,
    windowMs: DAY_MS,
    errorCode: ERROR_CODES.AI_QUOTA_EXCEEDED,
    errorMessage:
      "Daily thumbnail generation limit reached. Please try again tomorrow.",
  });

  await consumeRateLimit({
    key: `quota:thumb:15m:ip:${ip}`,
    limit: limit15m * 2,
    windowMs: FIFTEEN_MIN_MS,
    errorCode: ERROR_CODES.RATE_LIMITED,
    errorMessage:
      "Too many generation requests from this network. Please wait a few minutes.",
  });
}

export async function enforceCreatorQuota(req) {
  const userId = String(req.user.userId);
  const ip = getClientIp(req);

  const limit15m = Number(process.env.AI_CREATOR_LIMIT_15M) || 20;
  const limitDaily = Number(process.env.AI_CREATOR_LIMIT_DAILY) || 80;
  const global15m = Number(process.env.AI_CREATOR_GLOBAL_15M) || 240;
  const globalDaily = Number(process.env.AI_CREATOR_GLOBAL_DAILY) || 1000;

  await consumeRateLimit({
    key: "quota:creator:15m:global",
    limit: global15m,
    windowMs: FIFTEEN_MIN_MS,
    errorCode: ERROR_CODES.AI_QUOTA_EXCEEDED,
    errorMessage:
      "Free Creator Assistant capacity is temporarily busy. Please wait a moment and try again.",
  });

  await consumeRateLimit({
    key: "quota:creator:day:global",
    limit: globalDaily,
    windowMs: DAY_MS,
    errorCode: ERROR_CODES.AI_QUOTA_EXCEEDED,
    errorMessage:
      "Daily free-tier Creator Assistant quota has been reached. Please try again tomorrow.",
  });

  await consumeRateLimit({
    key: `quota:creator:15m:user:${userId}`,
    limit: limit15m,
    windowMs: FIFTEEN_MIN_MS,
    errorCode: ERROR_CODES.RATE_LIMITED,
    errorMessage:
      "Creator Assistant rate limit reached. Please wait a few minutes and try again.",
  });

  await consumeRateLimit({
    key: `quota:creator:day:user:${userId}`,
    limit: limitDaily,
    windowMs: DAY_MS,
    errorCode: ERROR_CODES.AI_QUOTA_EXCEEDED,
    errorMessage:
      "Daily Creator Assistant usage limit reached. Please try again tomorrow.",
  });

  await consumeRateLimit({
    key: `quota:creator:15m:ip:${ip}`,
    limit: limit15m * 2,
    windowMs: FIFTEEN_MIN_MS,
    errorCode: ERROR_CODES.RATE_LIMITED,
    errorMessage:
      "Too many Creator Assistant requests from this network. Please wait a moment.",
  });
}
