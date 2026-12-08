import { ERROR_CODES } from "./errorCodes.js";

export class AppError extends Error {
  constructor(
    statusCode,
    code,
    message,
    { details = undefined, cause = undefined, isOperational = true } = {}
  ) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode || 500;
    this.code = code || ERROR_CODES.INTERNAL_ERROR;
    this.isOperational = isOperational;
    this.details = details;
    if (cause) {
      this.cause = cause;
    }
    Error.captureStackTrace?.(this, this.constructor);
  }
}
