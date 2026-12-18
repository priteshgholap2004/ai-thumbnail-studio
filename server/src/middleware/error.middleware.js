import { AppError } from "../utils/AppError.js";
import { ERROR_CODES } from "../utils/errorCodes.js";
import { redactValue } from "../utils/redact.js";

function parseEmbeddedProviderJson(message) {
  if (typeof message !== "string") return null;
  const trimmed = message.trim();
  if (!trimmed.startsWith("{")) return null;
  try {
    const parsed = JSON.parse(trimmed);
    return parsed?.error && typeof parsed.error === "object"
      ? parsed.error
      : parsed;
  } catch {
    return null;
  }
}

export function classifyError(err) {
  if (err instanceof AppError) {
    return err;
  }

  if (err?.type === "entity.parse.failed" || err instanceof SyntaxError) {
    return new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      "Invalid JSON payload.",
      { cause: err }
    );
  }

  if (err?.name === "CastError") {
    return new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      "Invalid resource identifier.",
      { cause: err }
    );
  }

  if (err?.name === "ValidationError") {
    return new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      "Please check the submitted fields and try again.",
      { cause: err }
    );
  }

  if (err?.code === 11000) {
    return new AppError(
      409,
      ERROR_CODES.USER_EXISTS,
      "An account with that email already exists.",
      { cause: err }
    );
  }

  if (
    err?.name === "JsonWebTokenError" ||
    err?.name === "TokenExpiredError"
  ) {
    return new AppError(
      401,
      ERROR_CODES.INVALID_TOKEN,
      "Your session has expired. Please sign in again.",
      { cause: err }
    );
  }

  if (err?.name?.startsWith("Mongo")) {
    return new AppError(
      503,
      ERROR_CODES.DATABASE_ERROR,
      "Service is temporarily unable to process your request. Please try again.",
      { cause: err }
    );
  }

  // Gemini SDK / provider JSON error classification
  const embedded = parseEmbeddedProviderJson(err?.message);
  const providerStatus = embedded?.status || err?.statusText || "";
  const providerMessage = embedded?.message || err?.message || "";
  const providerCode = embedded?.code || err?.status || err?.statusCode;

  if (
    providerStatus === "FAILED_PRECONDITION" ||
    /location is not supported/i.test(providerMessage)
  ) {
    return new AppError(
      503,
      ERROR_CODES.AI_REGION_UNSUPPORTED,
      "The AI text service is currently unavailable from this server's region. Please try again later or contact support.",
      { cause: err }
    );
  }

  if (
    providerStatus === "RESOURCE_EXHAUSTED" ||
    providerCode === 429 ||
    err?.response?.status === 429 ||
    /quota|rate.?limit|too many requests/i.test(providerMessage)
  ) {
    return new AppError(
      429,
      ERROR_CODES.AI_QUOTA_EXCEEDED,
      "AI service rate limit reached. Please wait a moment and try again.",
      { cause: err }
    );
  }

  if (providerCode === 401) {
    return new AppError(
      502,
      ERROR_CODES.AI_AUTH_ERROR,
      "Upstream AI credentials are invalid or missing.",
      { cause: err }
    );
  }

  if (providerCode === 403 && !/location|region/i.test(providerMessage)) {
    return new AppError(
      503,
      ERROR_CODES.AI_PERMISSION_DENIED,
      "Upstream AI service denied access due to permissions.",
      { cause: err }
    );
  }

  if (
    providerCode === 404 ||
    (providerCode === 400 && /model|decommissioned|not found/i.test(providerMessage))
  ) {
    return new AppError(
      502,
      ERROR_CODES.AI_MODEL_UNAVAILABLE,
      "The configured AI model is unavailable or unsupported.",
      { cause: err }
    );
  }

  if (
    embedded ||
    err?.name === "ApiError" ||
    /services[\\/](?:groq|cloudflare|gemini|thumbnail|pollinations)\.service/i.test(
      err?.stack || ""
    )
  ) {
    return new AppError(
      503,
      ERROR_CODES.AI_PROVIDER_UNAVAILABLE,
      "AI service is temporarily unavailable. Please try again in a few moments.",
      { cause: err }
    );
  }

  if (
    err?.code === "ECONNABORTED" ||
    err?.code === "ETIMEDOUT" ||
    err?.code === "ECONNREFUSED" ||
    err?.code === "ENOTFOUND"
  ) {
    return new AppError(
      503,
      ERROR_CODES.AI_NETWORK_ERROR,
      "An upstream service timed out or could not be reached. Please try again.",
      { cause: err }
    );
  }

  return new AppError(
    500,
    ERROR_CODES.INTERNAL_ERROR,
    "Something went wrong on our end. Please try again.",
    { cause: err, isOperational: false }
  );
}

export const notFoundHandler = (req, _res, next) => {
  next(
    new AppError(
      404,
      ERROR_CODES.ROUTE_NOT_FOUND,
      `Endpoint ${req.method} ${req.originalUrl?.split("?")[0] || req.url} was not found.`
    )
  );
};

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, _next) => {
  const normalized = classifyError(err);
  const requestId = req.requestId || null;
  if (res.locals) {
    res.locals.errorCode = normalized.code;
  }

  const logPayload = redactValue({
    timestamp: new Date().toISOString(),
    requestId,
    method: req.method,
    path: req.originalUrl ? req.originalUrl.split("?")[0] : req.url,
    statusCode: normalized.statusCode,
    code: normalized.code,
    userId: req.user?.userId || null,
    error: normalized.cause || err,
  });

  console.error("[API_ERROR]", JSON.stringify(logPayload));

  const responseBody = {
    success: false,
    code: normalized.code,
    message: normalized.message,
    ...(requestId ? { requestId } : {}),
    ...(normalized.details ? { details: normalized.details } : {}),
  };

  return res.status(normalized.statusCode).json(responseBody);
};

export default errorHandler;
