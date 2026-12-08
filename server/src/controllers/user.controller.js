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

const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
  maxAge: 7 * 24 * 60 * 60 * 1000,
};

export const registerUser = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;

  if (!name?.trim() || !email?.trim() || !password) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      "All fields are required"
    );
  }

  if (password.length < 8) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      "Password must be at least 8 characters."
    );
  }

  const normalizedEmail = email.trim().toLowerCase();
  const existingUser = await User.findOne({ email: normalizedEmail });
  if (existingUser) {
    throw new AppError(409, ERROR_CODES.USER_EXISTS, "User already exists");
  }

  const user = await User.create({
    name: name.trim(),
    email: normalizedEmail,
    password,
  });

  const token = jwt.sign(
    { userId: user._id },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN }
  );

  return res
    .cookie("token", token, cookieOptions)
    .status(201)
    .json({
      success: true,
      message: "User registered successfully",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        credits: user.credits,
      },
    });
});

export const loginUser = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  if (!email?.trim() || !password) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      "Email and password are required"
    );
  }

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

  const token = jwt.sign(
    { userId: user._id },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN }
  );

  return res
    .cookie("token", token, cookieOptions)
    .status(200)
    .json({
      success: true,
      message: "Login Successful",
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        credits: user.credits,
      },
    });
});

export const getProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.userId).select("-password");

  if (!user) {
    throw new AppError(404, ERROR_CODES.NOT_FOUND, "User not found");
  }

  return res.status(200).json({
    success: true,
    user,
  });
});

export const logoutUser = (_req, res) => {
  return res
    .clearCookie("token", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    })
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

  const resetUrl = `${process.env.CLIENT_URL}/reset-password/${resetToken}`;

  try {
    await sendEmail({
      to: user.email,
      subject: "Reset Your Password",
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

    return res.status(200).json({
      success: true,
      message:
        "Password reset is configured, but email delivery is currently restricted in this demo environment.",
    });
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
