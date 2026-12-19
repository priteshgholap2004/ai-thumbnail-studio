import jwt from "jsonwebtoken";
import bcrypt from "bcrypt";
import crypto from "crypto";
import User from "../models/User.model.js";
import asyncHandler from "../utils/asyncHandler.js";
import generateResetToken from "../utils/generateResetToken.js";
import { sendEmail } from "../services/email.service.js";
import { AppError } from "../utils/AppError.js";
import { ERROR_CODES } from "../utils/errorCodes.js";
import { redactValue } from "../utils/redact.js";
import { consumeRateLimit, getClientIp } from "../utils/rateLimiter.js";
import {
  initiateExistingUserVerification,
  registerWithOtp,
} from "./auth.controller.js";
import { reconcileFreeMonthlyCredits } from "../services/credit.service.js";
import {
  getUserFeatureSet,
  resolveEffectivePlanId,
  assertUserFeature,
  FEATURE_KEYS,
} from "../services/entitlement.service.js";
import {
  getAuthCookieOptions,
  resolvePrimaryClientUrl,
} from "../utils/clientUrl.js";

export const registerUser = registerWithOtp;

export const loginUser = asyncHandler(async (req, res) => {
  const { email, password } = req.body || {};

  if (!email?.trim() || !password) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      "Email and password are required"
    );
  }

  const ip = getClientIp(req);
  await consumeRateLimit({
    key: `login:ip:${ip}`,
    limit: 25,
    windowMs: 15 * 60 * 1000,
    errorCode: ERROR_CODES.RATE_LIMITED,
    errorMessage: "Too many login attempts. Please wait a few minutes and try again.",
  });

  const user = await User.findOne({ email: email.trim().toLowerCase() });
  if (!user) {
    throw new AppError(
      401,
      ERROR_CODES.INVALID_CREDENTIALS,
      "Invalid email or password"
    );
  }

  const isPasswordMatch = await bcrypt.compare(password, user.password);
  if (!isPasswordMatch) {
    throw new AppError(
      401,
      ERROR_CODES.INVALID_CREDENTIALS,
      "Invalid email or password"
    );
  }

  // Enforce email verification server-side (supports existing unverified legacy users)
  if (user.isEmailVerified !== true) {
    await initiateExistingUserVerification(req, user);
  }

  if (user.accountStatus === "suspended") {
    throw new AppError(
      403,
      ERROR_CODES.FORBIDDEN,
      "Your account has been suspended. Please contact support."
    );
  }

  const synced = await reconcileFreeMonthlyCredits(user._id).catch(() => user);
  const effectiveUser = synced || user;
  const effectivePlan = resolveEffectivePlanId(effectiveUser);
  const features = Array.from(getUserFeatureSet(effectiveUser));

  const token = jwt.sign(
    { userId: user._id },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN }
  );

  return res
    .cookie("token", token, getAuthCookieOptions(req))
    .status(200)
    .json({
      success: true,
      message: "Login Successful",
      user: {
        id: user.id,
        _id: user._id,
        name: user.name,
        email: user.email,
        credits: effectiveUser.credits,
        role: user.role || "user",
        plan: effectivePlan,
        accountStatus: user.accountStatus || "active",
        entitlementPeriodStart: effectiveUser.entitlementPeriodStart || null,
        entitlementPeriodEnd: effectiveUser.entitlementPeriodEnd || null,
        nextFreeCreditAt: effectiveUser.nextFreeCreditAt || null,
        isEmailVerified: user.isEmailVerified,
        features,
      },
    });
});

export const getProfile = asyncHandler(async (req, res) => {
  await reconcileFreeMonthlyCredits(req.user.userId).catch(() => null);
  const user = await User.findById(req.user.userId).select("-password");

  if (!user) {
    throw new AppError(404, ERROR_CODES.NOT_FOUND, "User not found");
  }

  const plain = typeof user.toObject === "function" ? user.toObject() : { ...user };
  const effectivePlan = resolveEffectivePlanId(plain);
  const features = Array.from(getUserFeatureSet(plain));

  return res.status(200).json({
    success: true,
    user: {
      ...plain,
      plan: effectivePlan,
      accountStatus: plain.accountStatus || "active",
      features,
    },
  });
});

export const updateProfile = asyncHandler(async (req, res) => {
  const rawName = typeof req.body?.name === "string" ? req.body.name.trim() : "";

  if (!rawName) {
    throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, "Full name is required.");
  }
  if (rawName.length < 2 || rawName.length > 60) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      "Full name must be between 2 and 60 characters."
    );
  }

  const user = await User.findByIdAndUpdate(
    req.user.userId,
    { $set: { name: rawName } },
    { new: true }
  ).select("-password");

  if (!user) {
    throw new AppError(404, ERROR_CODES.NOT_FOUND, "User not found");
  }

  return res.status(200).json({
    success: true,
    message: "Profile updated successfully.",
    user,
  });
});

export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword, confirmPassword } = req.body || {};

  if (!currentPassword || !newPassword || !confirmPassword) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      "All password fields are required."
    );
  }

  if (String(newPassword).length < 8) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      "New password must be at least 8 characters."
    );
  }

  if (newPassword !== confirmPassword) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      "New passwords do not match."
    );
  }

  if (currentPassword === newPassword) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      "New password must be different from your current password."
    );
  }

  const user = await User.findById(req.user.userId);
  if (!user) {
    throw new AppError(404, ERROR_CODES.NOT_FOUND, "User not found");
  }

  const isMatch = await bcrypt.compare(currentPassword, user.password);
  if (!isMatch) {
    throw new AppError(
      401,
      ERROR_CODES.INVALID_CREDENTIALS,
      "Current password is incorrect."
    );
  }

  user.password = newPassword;
  await user.save();

  return res.status(200).json({
    success: true,
    message: "Password updated successfully.",
  });
});

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const SAFE_LOGO_DATA_URL_RE =
  /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/;

function sanitizeBrandKitPayload(rawKit = {}) {
  const {
    channelName = "",
    tagline = "",
    primaryColor = "#18181b",
    accentColor = "#38bdf8",
    textColor = "#ffffff",
    fontFamily = "Inter, system-ui, sans-serif",
    logoDataUrl = "",
  } = rawKit;

  const trimmedChannel = String(channelName).trim();
  const trimmedTagline = String(tagline).trim();
  const trimmedLogo = String(logoDataUrl || "").trim();

  if (trimmedChannel.length > 60) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      "Channel name must be 60 characters or fewer."
    );
  }
  if (trimmedTagline.length > 120) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      "Tagline must be 120 characters or fewer."
    );
  }

  for (const [label, value] of [
    ["Primary color", primaryColor],
    ["Accent color", accentColor],
    ["Text color", textColor],
  ]) {
    if (!HEX_COLOR_RE.test(String(value))) {
      throw new AppError(
        400,
        ERROR_CODES.VALIDATION_ERROR,
        `${label} must be a valid 6-digit hex color (e.g. #18181b).`
      );
    }
  }

  if (trimmedLogo) {
    if (!SAFE_LOGO_DATA_URL_RE.test(trimmedLogo)) {
      throw new AppError(
        400,
        ERROR_CODES.VALIDATION_ERROR,
        "Brand logo must be a valid PNG, JPEG, or WebP image."
      );
    }
    if (trimmedLogo.length > 350_000) {
      throw new AppError(
        400,
        ERROR_CODES.VALIDATION_ERROR,
        "Brand logo image is too large (max ~250KB)."
      );
    }
  }

  return {
    channelName: trimmedChannel,
    tagline: trimmedTagline,
    primaryColor,
    accentColor,
    textColor,
    fontFamily: String(fontFamily || "Inter, system-ui, sans-serif").slice(
      0,
      100
    ),
    logoDataUrl: trimmedLogo,
  };
}

function attachUserEntitlements(userDoc) {
  const plain =
    typeof userDoc?.toObject === "function" ? userDoc.toObject() : { ...userDoc };
  return {
    ...plain,
    plan: resolveEffectivePlanId(plain),
    accountStatus: plain.accountStatus || "active",
    features: Array.from(getUserFeatureSet(plain)),
  };
}

export const updateBrandKit = asyncHandler(async (req, res) => {
  await assertUserFeature(req.user.userId, FEATURE_KEYS.BRAND_KIT);
  const sanitizedKit = sanitizeBrandKitPayload(req.body || {});

  const user = await User.findByIdAndUpdate(
    req.user.userId,
    { $set: { brandKit: sanitizedKit } },
    { new: true }
  ).select("-password");

  if (!user) {
    throw new AppError(404, ERROR_CODES.NOT_FOUND, "User not found");
  }

  return res.status(200).json({
    success: true,
    message: "Brand kit saved.",
    user: attachUserEntitlements(user),
  });
});

export const updateBrandKits = asyncHandler(async (req, res) => {
  await assertUserFeature(req.user.userId, FEATURE_KEYS.MULTIPLE_BRAND_KITS);

  const rawList = Array.isArray(req.body?.brandKits) ? req.body.brandKits : null;
  if (!rawList || rawList.length === 0) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      "Provide between 1 and 5 brand kits."
    );
  }
  if (rawList.length > 5) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      "Pro plans support up to 5 channel brand kits."
    );
  }

  const sanitizedList = rawList.map((kit, idx) => ({
    id: String(kit?.id || `kit_${idx + 1}`).slice(0, 48),
    ...sanitizeBrandKitPayload(kit),
  }));

  const user = await User.findByIdAndUpdate(
    req.user.userId,
    {
      $set: {
        brandKits: sanitizedList,
        brandKit: {
          channelName: sanitizedList[0].channelName,
          tagline: sanitizedList[0].tagline,
          primaryColor: sanitizedList[0].primaryColor,
          accentColor: sanitizedList[0].accentColor,
          textColor: sanitizedList[0].textColor,
          fontFamily: sanitizedList[0].fontFamily,
          logoDataUrl: sanitizedList[0].logoDataUrl,
        },
      },
    },
    { new: true }
  ).select("-password");

  if (!user) {
    throw new AppError(404, ERROR_CODES.NOT_FOUND, "User not found");
  }

  return res.status(200).json({
    success: true,
    message: "Channel brand kits saved.",
    user: attachUserEntitlements(user),
  });
});

export const logoutUser = (req, res) => {
  return res
    .clearCookie("token", getAuthCookieOptions(req, { includeMaxAge: false }))
    .status(200)
    .json({
      success: true,
      message: "Logged out successfully",
    });
};

export const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;

  if (!email?.trim()) {
    throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, "Email is required");
  }

  const ip = getClientIp(req);
  await consumeRateLimit({
    key: `forgot-pw:ip:${ip}`,
    limit: 8,
    windowMs: 15 * 60 * 1000,
    errorCode: ERROR_CODES.RATE_LIMITED,
    errorMessage: "Too many password reset requests. Please wait a few minutes.",
  });

  const user = await User.findOne({ email: email.trim().toLowerCase() });

  // Prevent email enumeration
  if (!user) {
    return res.status(200).json({
      success: true,
      message:
        "If an account with that email exists, a password reset link has been sent.",
    });
  }

  const { resetToken, hashedToken } = generateResetToken();

  user.resetPasswordToken = hashedToken;
  user.resetPasswordExpire = Date.now() + 15 * 60 * 1000;

  await user.save();

  const clientBase = resolvePrimaryClientUrl(req);
  const resetUrl = `${clientBase}/reset-password/${resetToken}`;

  try {
    await sendEmail({
      to: user.email,
      subject: "Reset Your Password",
      text: [
        `Hello ${user.name},`,
        "",
        "Use the link below to reset your PNG Studios password:",
        resetUrl,
        "",
        "This link expires in 15 minutes.",
        "",
        "If you did not request a password reset, please ignore this email.",
      ].join("\n"),
      html: `
        <h2>Reset Your Password</h2>
        <p>Hello ${user.name},</p>
        <p>Click the button below to reset your password.</p>
        <p>
          <a
            href="${resetUrl}"
            style="display:inline-block;padding:12px 24px;background:#18181b;color:white;text-decoration:none;border-radius:8px;font-weight:bold;"
          >
            Reset Password
          </a>
        </p>
        <p>Or copy this link into your browser:</p>
        <p>${resetUrl}</p>
        <p>This link expires in <strong>15 minutes</strong>.</p>
      `,
    });
  } catch (emailError) {
    console.error(
      "[EMAIL_DELIVERY_WARNING]",
      JSON.stringify(
        redactValue({
          requestId: req.requestId || null,
          error: emailError,
        })
      )
    );

    user.resetPasswordToken = undefined;
    user.resetPasswordExpire = undefined;
    await user.save();

    throw emailError;
  }

  return res.status(200).json({
    success: true,
    message:
      "If an account with that email exists, a password reset link has been sent.",
  });
});

export const resetPassword = asyncHandler(async (req, res) => {
  const { token } = req.params;
  const { password, confirmPassword } = req.body;

  if (!token) {
    throw new AppError(
      400,
      ERROR_CODES.INVALID_TOKEN,
      "Invalid or expired reset token."
    );
  }

  if (!password || !confirmPassword) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      "Please provide both password fields."
    );
  }

  if (password.length < 8) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      "Password must be at least 8 characters."
    );
  }

  if (password !== confirmPassword) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      "Passwords do not match."
    );
  }

  const hashedToken = crypto
    .createHash("sha256")
    .update(token)
    .digest("hex");

  const user = await User.findOne({
    resetPasswordToken: hashedToken,
    resetPasswordExpire: { $gt: Date.now() },
  });

  if (!user) {
    throw new AppError(
      400,
      ERROR_CODES.INVALID_TOKEN,
      "Invalid or expired reset token."
    );
  }

  user.password = password;
  user.resetPasswordToken = undefined;
  user.resetPasswordExpire = undefined;

  await user.save();

  return res.status(200).json({
    success: true,
    message: "Password reset successful. You can now log in.",
  });
});
