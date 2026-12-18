import bcrypt from "bcrypt";
import User from "../models/User.model.js";
import PendingRegistration from "../models/PendingRegistration.model.js";
import EmailVerification from "../models/EmailVerification.model.js";
import asyncHandler from "../utils/asyncHandler.js";
import { AppError } from "../utils/AppError.js";
import { ERROR_CODES } from "../utils/errorCodes.js";
import {
  generateSixDigitOtp,
  getOtpConfig,
  hashOtp,
  isValidEmailFormat,
  maskEmail,
  normalizeEmail,
  verifyOtpDigest,
} from "../utils/otp.js";
import { isDisposableEmailDomain } from "../utils/disposableDomains.js";
import { consumeRateLimit, getClientIp } from "../utils/rateLimiter.js";
import { sendVerificationEmail } from "../services/email.service.js";
import { recordRegistrationCreditReward } from "../services/credit.service.js";

const HOUR_MS = 60 * 60 * 1000;
const FIFTEEN_MIN_MS = 15 * 60 * 1000;

function computeCooldownRemaining(lastSentAt, cooldownSeconds, now = new Date()) {
  if (!lastSentAt) return 0;
  const elapsedMs = now.getTime() - new Date(lastSentAt).getTime();
  const remainingMs = cooldownSeconds * 1000 - elapsedMs;
  return remainingMs > 0 ? Math.ceil(remainingMs / 1000) : 0;
}

function resolveHourlyResendWindow(existing, now, maxResendsPerHour) {
  const windowExpired =
    !existing?.resendWindowStart ||
    now.getTime() - new Date(existing.resendWindowStart).getTime() >= HOUR_MS;

  const resendWindowStart = windowExpired ? now : existing.resendWindowStart;
  const currentCount = windowExpired ? 0 : existing.resendCount || 0;

  if (currentCount >= maxResendsPerHour) {
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil(
        (new Date(resendWindowStart).getTime() + HOUR_MS - now.getTime()) /
          1000
      )
    );
    throw new AppError(
      429,
      ERROR_CODES.RATE_LIMITED,
      "Maximum verification email limit reached. Please try again later.",
      { details: { retryAfterSeconds } }
    );
  }

  return {
    resendWindowStart,
    nextResendCount: currentCount + 1,
  };
}

export const registerWithOtp = asyncHandler(async (req, res) => {
  const config = getOtpConfig();
  const ip = getClientIp(req);
  await consumeRateLimit({
    key: `register:ip:${ip}`,
    limit: 20,
    windowMs: HOUR_MS,
    errorMessage: "Too many registration attempts. Please try again later.",
  });

  const { name, email, password, confirmPassword } = req.body || {};

  if (!name?.trim() || !email?.trim() || !password) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      "All fields are required"
    );
  }

  if (name.trim().length > 100) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      "Name must be 100 characters or fewer."
    );
  }

  if (!isValidEmailFormat(email)) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      "Please enter a valid email address."
    );
  }

  const normalizedEmail = normalizeEmail(email);

  if (isDisposableEmailDomain(normalizedEmail)) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      "Temporary or disposable email addresses are not supported."
    );
  }

  if (typeof password !== "string" || password.length < 8) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      "Password must be at least 8 characters."
    );
  }

  if (password.length > 128) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      "Password must be 128 characters or fewer."
    );
  }

  if (confirmPassword !== undefined && password !== confirmPassword) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      "Passwords do not match."
    );
  }

  const existingUser = await User.findOne({ email: normalizedEmail }).select(
    "_id isEmailVerified"
  );
  if (existingUser) {
    throw new AppError(
      409,
      ERROR_CODES.USER_EXISTS,
      existingUser.isEmailVerified
        ? "An account with this email already exists."
        : "An account with this email already exists. Please sign in to verify your email."
    );
  }

  const now = new Date();
  const existingPending = await PendingRegistration.findOne({
    email: normalizedEmail,
  });

  if (existingPending) {
    const cooldownRemaining = computeCooldownRemaining(
      existingPending.lastOtpSentAt,
      config.resendCooldownSeconds,
      now
    );
    if (cooldownRemaining > 0) {
      throw new AppError(
        429,
        ERROR_CODES.OTP_RESEND_COOLDOWN,
        `Please wait ${cooldownRemaining} seconds before requesting another verification code.`,
        { details: { retryAfterSeconds: cooldownRemaining } }
      );
    }
  }

  // Persistent per-email hourly cap across re-registrations and resends
  await consumeRateLimit({
    key: `otp:email:${normalizedEmail}`,
    limit: config.maxResendsPerHour,
    windowMs: HOUR_MS,
    errorMessage:
      "Too many verification emails requested for this address. Please try again later.",
  });

  const { resendWindowStart, nextResendCount } = resolveHourlyResendWindow(
    existingPending,
    now,
    config.maxResendsPerHour
  );

  const passwordHash = await bcrypt.hash(password, 10);
  const otp = generateSixDigitOtp();
  const otpDigest = hashOtp(normalizedEmail, otp);
  const otpExpiresAt = new Date(
    now.getTime() + config.expiryMinutes * 60 * 1000
  );
  const expiresAt = new Date(
    now.getTime() + config.pendingTtlHours * HOUR_MS
  );

  let createdNew = false;
  let pendingDoc;

  if (existingPending) {
    existingPending.name = name.trim();
    existingPending.passwordHash = passwordHash;
    existingPending.otpDigest = otpDigest;
    existingPending.otpExpiresAt = otpExpiresAt;
    existingPending.failedAttempts = 0;
    existingPending.lastOtpSentAt = now;
    existingPending.resendCount = nextResendCount;
    existingPending.resendWindowStart = resendWindowStart;
    existingPending.expiresAt = expiresAt;
    pendingDoc = await existingPending.save();
  } else {
    createdNew = true;
    pendingDoc = await PendingRegistration.create({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
      otpDigest,
      otpExpiresAt,
      failedAttempts: 0,
      lastOtpSentAt: now,
      resendCount: nextResendCount,
      resendWindowStart,
      expiresAt,
    });
  }

  try {
    await sendVerificationEmail({
      to: normalizedEmail,
      otp,
      expiryMinutes: config.expiryMinutes,
    });
  } catch (emailError) {
    if (createdNew && pendingDoc?._id) {
      await PendingRegistration.deleteOne({ _id: pendingDoc._id });
    }
    throw emailError;
  }

  return res.status(201).json({
    success: true,
    verificationRequired: true,
    message:
      "Verification code sent. Enter the 6-digit code from your email to activate your account.",
    email: maskEmail(normalizedEmail),
    expiresInSeconds: config.expiryMinutes * 60,
    resendCooldownSeconds: config.resendCooldownSeconds,
  });
});

export const verifyEmailOtp = asyncHandler(async (req, res) => {
  const config = getOtpConfig();
  const ip = getClientIp(req);

  await consumeRateLimit({
    key: `verify:ip:${ip}`,
    limit: 30,
    windowMs: FIFTEEN_MIN_MS,
    errorMessage: "Too many verification attempts. Please try again later.",
  });

  const { email, otp } = req.body || {};

  if (!isValidEmailFormat(email)) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      "Please enter a valid email address."
    );
  }

  const cleanOtp = typeof otp === "string" ? otp.trim() : "";
  if (!/^\d{6}$/.test(cleanOtp)) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      "Please enter a valid 6-digit verification code."
    );
  }

  const normalizedEmail = normalizeEmail(email);

  await consumeRateLimit({
    key: `verify:email:${normalizedEmail}`,
    limit: 15,
    windowMs: FIFTEEN_MIN_MS,
    errorMessage: "Too many verification attempts. Please try again later.",
  });

  const pending = await PendingRegistration.findOne({
    email: normalizedEmail,
  });
  const legacyChallenge = pending
    ? null
    : await EmailVerification.findOne({ email: normalizedEmail });

  const challenge = pending || legacyChallenge;
  const Model = pending ? PendingRegistration : EmailVerification;

  // Generic failure prevents user enumeration for unknown or already-verified emails
  if (!challenge) {
    throw new AppError(
      400,
      ERROR_CODES.INVALID_OTP,
      "Invalid or expired verification code."
    );
  }

  const now = new Date();

  if (challenge.failedAttempts >= config.maxAttempts) {
    throw new AppError(
      429,
      ERROR_CODES.OTP_MAX_ATTEMPTS,
      "Maximum verification attempts reached. Please request a new verification code."
    );
  }

  if (challenge.otpExpiresAt <= now) {
    throw new AppError(
      400,
      ERROR_CODES.OTP_EXPIRED,
      "Verification code has expired. Please request a new code."
    );
  }

  const matches = verifyOtpDigest(normalizedEmail, cleanOtp, challenge.otpDigest);

  if (!matches) {
    const updated = await Model.findOneAndUpdate(
      { _id: challenge._id, otpDigest: challenge.otpDigest },
      { $inc: { failedAttempts: 1 } },
      { new: true }
    );

    if (updated && updated.failedAttempts >= config.maxAttempts) {
      throw new AppError(
        429,
        ERROR_CODES.OTP_MAX_ATTEMPTS,
        "Maximum verification attempts reached. Please request a new verification code."
      );
    }

    throw new AppError(
      400,
      ERROR_CODES.INVALID_OTP,
      "Invalid or expired verification code."
    );
  }

  // Atomically consume the OTP challenge so concurrent/replay requests cannot succeed twice
  const consumed = await Model.findOneAndDelete({
    _id: challenge._id,
    otpDigest: challenge.otpDigest,
    otpExpiresAt: { $gt: now },
    failedAttempts: { $lt: config.maxAttempts },
  });

  if (!consumed) {
    throw new AppError(
      400,
      ERROR_CODES.INVALID_OTP,
      "Invalid or expired verification code."
    );
  }

  if (pending) {
    const existing = await User.findOne({ email: normalizedEmail }).select(
      "_id"
    );
    if (existing) {
      throw new AppError(
        409,
        ERROR_CODES.USER_EXISTS,
        "An account with this email already exists."
      );
    }

    const newUser = new User({
      name: consumed.name,
      email: consumed.email,
      password: consumed.passwordHash,
      isEmailVerified: true,
      emailVerifiedAt: now,
    });
    newUser.$locals.passwordAlreadyHashed = true;

    try {
      await newUser.save();
      await recordRegistrationCreditReward(newUser, now);
    } catch (err) {
      if (err?.code === 11000) {
        throw new AppError(
          409,
          ERROR_CODES.USER_EXISTS,
          "An account with this email already exists.",
          { cause: err }
        );
      }
      throw err;
    }
  } else {
    // Existing unverified user: verify without granting additional registration credits
    await User.findOneAndUpdate(
      { _id: consumed.userId, isEmailVerified: { $ne: true } },
      {
        $set: {
          isEmailVerified: true,
          emailVerifiedAt: now,
        },
      }
    );
  }

  return res.status(200).json({
    success: true,
    verified: true,
    message: "Email verified successfully. You can now sign in.",
  });
});

export const resendVerificationOtp = asyncHandler(async (req, res) => {
  const config = getOtpConfig();
  const ip = getClientIp(req);

  await consumeRateLimit({
    key: `resend:ip:${ip}`,
    limit: 15,
    windowMs: HOUR_MS,
    errorMessage: "Too many resend requests. Please try again later.",
  });

  const { email } = req.body || {};

  if (!isValidEmailFormat(email)) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      "Please enter a valid email address."
    );
  }

  const normalizedEmail = normalizeEmail(email);

  const pending = await PendingRegistration.findOne({
    email: normalizedEmail,
  });
  const legacyChallenge = pending
    ? null
    : await EmailVerification.findOne({ email: normalizedEmail });

  const challenge = pending || legacyChallenge;

  // Prevent user enumeration when email is unknown or already verified
  if (!challenge) {
    return res.status(200).json({
      success: true,
      message:
        "If an unverified registration exists for this email, a new verification code has been sent.",
      resendCooldownSeconds: config.resendCooldownSeconds,
    });
  }

  const now = new Date();
  const cooldownRemaining = computeCooldownRemaining(
    challenge.lastOtpSentAt,
    config.resendCooldownSeconds,
    now
  );

  if (cooldownRemaining > 0) {
    throw new AppError(
      429,
      ERROR_CODES.OTP_RESEND_COOLDOWN,
      `Please wait ${cooldownRemaining} seconds before requesting another code.`,
      { details: { retryAfterSeconds: cooldownRemaining } }
    );
  }

  await consumeRateLimit({
    key: `otp:email:${normalizedEmail}`,
    limit: config.maxResendsPerHour,
    windowMs: HOUR_MS,
    errorMessage:
      "Maximum verification email limit reached. Please try again later.",
  });

  const { resendWindowStart, nextResendCount } = resolveHourlyResendWindow(
    challenge,
    now,
    config.maxResendsPerHour
  );

  const otp = generateSixDigitOtp();
  const otpDigest = hashOtp(normalizedEmail, otp);
  const otpExpiresAt = new Date(
    now.getTime() + config.expiryMinutes * 60 * 1000
  );

  // Overwriting otpDigest invalidates the previous OTP immediately
  challenge.otpDigest = otpDigest;
  challenge.otpExpiresAt = otpExpiresAt;
  challenge.failedAttempts = 0;
  challenge.lastOtpSentAt = now;
  challenge.resendCount = nextResendCount;
  challenge.resendWindowStart = resendWindowStart;
  await challenge.save();

  await sendVerificationEmail({
    to: normalizedEmail,
    otp,
    expiryMinutes: config.expiryMinutes,
  });

  return res.status(200).json({
    success: true,
    message: "A new verification code has been sent to your email.",
    email: maskEmail(normalizedEmail),
    expiresInSeconds: config.expiryMinutes * 60,
    resendCooldownSeconds: config.resendCooldownSeconds,
  });
});

export async function initiateExistingUserVerification(req, user) {
  const config = getOtpConfig();
  const ip = getClientIp(req);
  const normalizedEmail = normalizeEmail(user.email);
  const now = new Date();

  const existingChallenge = await EmailVerification.findOne({
    email: normalizedEmail,
  });

  if (existingChallenge) {
    const cooldownRemaining = computeCooldownRemaining(
      existingChallenge.lastOtpSentAt,
      config.resendCooldownSeconds,
      now
    );

    if (cooldownRemaining > 0) {
      throw new AppError(
        403,
        ERROR_CODES.EMAIL_VERIFICATION_REQUIRED,
        "Please verify your email address before signing in. Use the code already sent to your email.",
        {
          details: {
            email: maskEmail(normalizedEmail),
            retryAfterSeconds: cooldownRemaining,
            requiresVerification: true,
          },
        }
      );
    }
  }

  await consumeRateLimit({
    key: `resend:ip:${ip}`,
    limit: 15,
    windowMs: HOUR_MS,
    errorMessage: "Too many verification requests. Please try again later.",
  });

  await consumeRateLimit({
    key: `otp:email:${normalizedEmail}`,
    limit: config.maxResendsPerHour,
    windowMs: HOUR_MS,
    errorMessage:
      "Maximum verification email limit reached. Please try again later.",
  });

  const { resendWindowStart, nextResendCount } = resolveHourlyResendWindow(
    existingChallenge,
    now,
    config.maxResendsPerHour
  );

  const otp = generateSixDigitOtp();
  const otpDigest = hashOtp(normalizedEmail, otp);
  const otpExpiresAt = new Date(
    now.getTime() + config.expiryMinutes * 60 * 1000
  );
  const expiresAt = new Date(
    now.getTime() + config.pendingTtlHours * HOUR_MS
  );

  let createdVerificationDoc = null;
  if (existingChallenge) {
    const prevSnapshot = {
      otpDigest: existingChallenge.otpDigest,
      otpExpiresAt: existingChallenge.otpExpiresAt,
      failedAttempts: existingChallenge.failedAttempts,
      lastOtpSentAt: existingChallenge.lastOtpSentAt,
      resendCount: existingChallenge.resendCount,
      resendWindowStart: existingChallenge.resendWindowStart,
      expiresAt: existingChallenge.expiresAt,
    };

    existingChallenge.otpDigest = otpDigest;
    existingChallenge.otpExpiresAt = otpExpiresAt;
    existingChallenge.failedAttempts = 0;
    existingChallenge.lastOtpSentAt = now;
    existingChallenge.resendCount = nextResendCount;
    existingChallenge.resendWindowStart = resendWindowStart;
    existingChallenge.expiresAt = expiresAt;
    await existingChallenge.save();

    try {
      await sendVerificationEmail({
        to: normalizedEmail,
        otp,
        expiryMinutes: config.expiryMinutes,
      });
    } catch (emailError) {
      Object.assign(existingChallenge, prevSnapshot);
      await existingChallenge.save().catch(() => {});
      throw emailError;
    }
  } else {
    createdVerificationDoc = await EmailVerification.create({
      userId: user._id,
      email: normalizedEmail,
      otpDigest,
      otpExpiresAt,
      failedAttempts: 0,
      lastOtpSentAt: now,
      resendCount: nextResendCount,
      resendWindowStart,
      expiresAt,
    });

    try {
      await sendVerificationEmail({
        to: normalizedEmail,
        otp,
        expiryMinutes: config.expiryMinutes,
      });
    } catch (emailError) {
      if (createdVerificationDoc?._id) {
        await EmailVerification.deleteOne({ _id: createdVerificationDoc._id }).catch(
          () => {}
        );
      }
      throw emailError;
    }
  }

  throw new AppError(
    403,
    ERROR_CODES.EMAIL_VERIFICATION_REQUIRED,
    "Please verify your email address before signing in. We sent a 6-digit verification code to your email.",
    {
      details: {
        email: maskEmail(normalizedEmail),
        retryAfterSeconds: config.resendCooldownSeconds,
        requiresVerification: true,
      },
    }
  );
}
