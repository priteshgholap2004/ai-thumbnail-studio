import crypto from "node:crypto";
import { AppError } from "./AppError.js";
import { ERROR_CODES } from "./errorCodes.js";

export const DEFAULT_OTP_EXPIRY_MINUTES = 5;
export const DEFAULT_RESEND_COOLDOWN_SECONDS = 60;
export const DEFAULT_OTP_MAX_ATTEMPTS = 5;
export const DEFAULT_OTP_MAX_RESENDS_PER_HOUR = 5;
export const PENDING_REGISTRATION_TTL_HOURS = 24;

export function getOtpConfig() {
  return {
    expiryMinutes:
      Number(process.env.OTP_EXPIRY_MINUTES) || DEFAULT_OTP_EXPIRY_MINUTES,
    resendCooldownSeconds:
      Number(process.env.OTP_RESEND_COOLDOWN_SECONDS) ||
      DEFAULT_RESEND_COOLDOWN_SECONDS,
    maxAttempts:
      Number(process.env.OTP_MAX_ATTEMPTS) || DEFAULT_OTP_MAX_ATTEMPTS,
    maxResendsPerHour:
      Number(process.env.OTP_MAX_RESENDS_PER_HOUR) ||
      DEFAULT_OTP_MAX_RESENDS_PER_HOUR,
    pendingTtlHours: PENDING_REGISTRATION_TTL_HOURS,
  };
}

export function getOtpSecret() {
  const secret = process.env.EMAIL_OTP_SECRET;
  if (!secret || secret.trim().length < 16) {
    throw new AppError(
      503,
      ERROR_CODES.EMAIL_SERVICE_ERROR,
      "Email verification service is not configured on the server."
    );
  }
  return secret;
}

export function normalizeEmail(email) {
  return typeof email === "string" ? email.trim().toLowerCase() : "";
}

export function isValidEmailFormat(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(normalizeEmail(email));
}

export function maskEmail(email) {
  const normalized = normalizeEmail(email);
  const [local, domain] = normalized.split("@");
  if (!local || !domain) return "";
  if (local.length <= 2) {
    return `${local[0]}***@${domain}`;
  }
  return `${local.slice(0, 2)}***${local.slice(-1)}@${domain}`;
}

export function generateSixDigitOtp() {
  return crypto.randomInt(0, 1_000_000).toString().padStart(6, "0");
}

export function hashOtp(email, otp) {
  const secret = getOtpSecret();
  const normalized = normalizeEmail(email);
  return crypto
    .createHmac("sha256", secret)
    .update(`${normalized}:${String(otp).trim()}`)
    .digest("hex");
}

export function verifyOtpDigest(email, otp, expectedDigest) {
  if (typeof otp !== "string" || !/^\d{6}$/.test(otp.trim())) {
    return false;
  }
  if (
    typeof expectedDigest !== "string" ||
    !/^[a-f0-9]{64}$/i.test(expectedDigest)
  ) {
    return false;
  }

  const computedHex = hashOtp(email, otp.trim());
  const computedBuf = Buffer.from(computedHex, "hex");
  const expectedBuf = Buffer.from(expectedDigest.toLowerCase(), "hex");

  if (computedBuf.length !== expectedBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(computedBuf, expectedBuf);
}
