import { AppError } from "../utils/AppError.js";
import { ERROR_CODES } from "../utils/errorCodes.js";

const adminMiddleware = (req, _res, next) => {
  if (!req.user || req.user.role !== "admin") {
    return next(
      new AppError(
        403,
        ERROR_CODES.FORBIDDEN || "FORBIDDEN",
        "Administrator access is required for this resource."
      )
    );
  }
  return next();
};

export default adminMiddleware;
