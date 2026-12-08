import jwt from "jsonwebtoken";
import { AppError } from "../utils/AppError.js";
import { ERROR_CODES } from "../utils/errorCodes.js";

const authMiddleware = (req, _res, next) => {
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

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    return next();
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
};

export default authMiddleware;
