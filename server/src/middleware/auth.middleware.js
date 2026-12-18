import jwt from "jsonwebtoken";
import User from "../models/User.model.js";
import { AppError } from "../utils/AppError.js";
import { ERROR_CODES } from "../utils/errorCodes.js";

const authMiddleware = async (req, _res, next) => {
  const token = req.cookies?.token;

  if (!token) {
    return next(
      new AppError(
        401,
        ERROR_CODES.AUTH_REQUIRED,
        "Please sign in to continue."
      )
    );
  }

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch (err) {
    return next(
      new AppError(
        401,
        ERROR_CODES.INVALID_TOKEN,
        "Your session has expired. Please sign in again.",
        { cause: err }
      )
    );
  }

  try {
    const user = await User.findById(decoded.userId).select(
      "_id role isEmailVerified accountStatus plan entitlementPeriodEnd"
    );

    if (!user) {
      return next(
        new AppError(
          401,
          ERROR_CODES.INVALID_TOKEN,
          "Your session has expired. Please sign in again."
        )
      );
    }

    if (user.accountStatus === "suspended") {
      return next(
        new AppError(
          403,
          ERROR_CODES.FORBIDDEN,
          "Your account has been suspended. Please contact support."
        )
      );
    }

    if (user.isEmailVerified !== true) {
      return next(
        new AppError(
          403,
          ERROR_CODES.EMAIL_NOT_VERIFIED,
          "Please verify your email address before accessing your workspace."
        )
      );
    }

    req.user = {
      ...decoded,
      role: user.role || "user",
      plan: user.plan || "free",
      entitlementPeriodEnd: user.entitlementPeriodEnd || null,
    };
    return next();
  } catch (err) {
    return next(err);
  }
};

export default authMiddleware;
