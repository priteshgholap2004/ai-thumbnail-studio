const TECHNICAL_LEAK_PATTERNS = [
  /^\s*\{[\s\S]*\}\s*$/, // raw JSON string (e.g. Gemini SDK ApiError)
  /^\s*</, // HTML error page from proxy/CDN
  /\b(?:TypeError|ReferenceError|SyntaxError|CastError|ValidationError|MongoServerError|MongooseError)\b/,
  /\bE11000\b/,
  /\bat\s+[\w.$]+\s*\(/, // stack trace frame
  /\b(?:GEMINI_API_KEY|HF_API_KEY|GROQ_API_KEY|CLOUDFLARE_API_TOKEN|CLOUDFLARE_ACCOUNT_ID|MONGODB_URI|SMTP_USER|SMTP_PASS|GOOGLE_SCRIPT_URL|GOOGLE_SCRIPT_SECRET|CLOUDINARY_|EMAIL_OTP_SECRET)\b/,
  /\bgsk_[0-9A-Za-z_-]{10,}/,
];

function isTechnicalMessage(message) {
  if (typeof message !== "string" || !message.trim()) return true;
  if (message.length > 240) return true;
  return TECHNICAL_LEAK_PATTERNS.some((pattern) => pattern.test(message));
}

const CODE_CATALOG = {
  VALIDATION_ERROR: {
    title: "Invalid input",
    message: "Please check your entries and try again.",
    actionHint: "Review highlighted fields before submitting.",
    retryable: false,
  },
  AUTH_REQUIRED: {
    title: "Sign in required",
    message: "Your session has expired. Please sign in again.",
    actionHint: "Sign in to continue working in your studio.",
    retryable: false,
  },
  INVALID_TOKEN: {
    title: "Session or link invalid",
    message: "Your session or reset link has expired. Please try again.",
    actionHint: "Sign in again or request a new reset link.",
    retryable: false,
  },
  INVALID_CREDENTIALS: {
    title: "Sign in failed",
    message: "Invalid email or password.",
    actionHint: "Verify your credentials or reset your password.",
    retryable: false,
  },
  EMAIL_VERIFICATION_REQUIRED: {
    title: "Email verification required",
    message: "Please verify your email address before signing in.",
    actionHint: "Enter the 6-digit code sent to your email.",
    retryable: false,
  },
  EMAIL_NOT_VERIFIED: {
    title: "Email not verified",
    message: "Please verify your email address to access your workspace.",
    actionHint: "Sign in to complete email verification.",
    retryable: false,
  },
  INVALID_OTP: {
    title: "Invalid verification code",
    message: "Invalid or expired verification code.",
    actionHint: "Check the 6-digit code or request a new one.",
    retryable: false,
  },
  OTP_EXPIRED: {
    title: "Verification code expired",
    message: "Verification code has expired. Please request a new code.",
    actionHint: "Use Resend code to receive a fresh 6-digit OTP.",
    retryable: false,
  },
  OTP_MAX_ATTEMPTS: {
    title: "Too many incorrect attempts",
    message:
      "Maximum verification attempts reached. Please request a new verification code.",
    actionHint: "Use Resend code once the cooldown completes.",
    retryable: false,
  },
  OTP_RESEND_COOLDOWN: {
    title: "Please wait before resending",
    message: "Please wait before requesting another verification code.",
    actionHint: null,
    retryable: false,
  },
  USER_EXISTS: {
    title: "Account already exists",
    message: "An account with this email already exists.",
    actionHint: "Sign in instead or use a different email address.",
    retryable: false,
  },
  NOT_FOUND: {
    title: "Not found",
    message: "The requested item could not be found.",
    actionHint: "Refresh the list to sync with the latest data.",
    retryable: false,
  },
  ROUTE_NOT_FOUND: {
    title: "Endpoint unavailable",
    message: "This action is not supported right now.",
    actionHint: null,
    retryable: false,
  },
  INSUFFICIENT_CREDITS: {
    title: "Not enough credits",
    message: "You need at least 3 credits to generate a thumbnail.",
    actionHint: "Each thumbnail generation costs 3 credits.",
    retryable: false,
  },
  RATE_LIMITED: {
    title: "Too many requests",
    message:
      "You are making requests too quickly. Please wait a moment and try again.",
    actionHint: "Wait a few seconds before trying again.",
    retryable: true,
  },
  AI_QUOTA_EXCEEDED: {
    title: "AI free-tier limit reached",
    message:
      "The free AI service quota has been reached. Please wait a moment and try again.",
    actionHint: "Your input is preserved and no credits were deducted.",
    retryable: true,
  },
  AI_AUTH_ERROR: {
    title: "AI configuration error",
    message:
      "Upstream AI provider credentials could not be verified on the server.",
    actionHint: "No credits were deducted. Contact support or check server API keys.",
    retryable: false,
  },
  AI_PERMISSION_DENIED: {
    title: "AI access denied",
    message: "The AI provider token lacks permissions for this model.",
    actionHint: "No credits were deducted.",
    retryable: false,
  },
  AI_MODEL_UNAVAILABLE: {
    title: "AI model unavailable",
    message: "The configured AI model is unavailable or unsupported right now.",
    actionHint: "No credits were deducted.",
    retryable: false,
  },
  AI_NETWORK_ERROR: {
    title: "Upstream network issue",
    message: "Could not reach the AI provider. Please try again shortly.",
    actionHint: "Your prompt is preserved and failed runs refund credits.",
    retryable: true,
  },
  REQUEST_TIMEOUT: {
    title: "Generation timed out",
    message: "The AI request exceeded its deadline. Check History or try again.",
    actionHint: "Reserved credits are automatically refunded if generation failed.",
    retryable: true,
  },
  AI_REGION_UNSUPPORTED: {
    title: "AI text service unavailable in region",
    message:
      "The AI text service is currently unavailable from the server's region. Please try again later or contact support.",
    actionHint: "No credits were deducted.",
    retryable: false,
  },
  AI_PROVIDER_UNAVAILABLE: {
    title: "AI service temporarily busy",
    message:
      "The AI service is temporarily unavailable. Please try again in a few moments.",
    actionHint: "Your prompt is preserved.",
    retryable: true,
  },
  AI_INVALID_RESPONSE: {
    title: "Incomplete AI response",
    message: "The AI service returned an incomplete result. Please try again.",
    actionHint: "Try rephrasing your prompt slightly or retry.",
    retryable: true,
  },
  STORAGE_UNAVAILABLE: {
    title: "Storage unavailable",
    message: "Image storage is temporarily unavailable. Please try again.",
    actionHint: null,
    retryable: true,
  },
  EMAIL_SERVICE_ERROR: {
    title: "Email service unavailable",
    message: "We could not send the email right now. Please try again later.",
    actionHint: null,
    retryable: true,
  },
  NETWORK_ERROR: {
    title: "Connection failed",
    message:
      "Unable to reach the server. Check your internet connection and try again.",
    actionHint: "Verify your network connection.",
    retryable: true,
  },
  TIMEOUT: {
    title: "Request timed out",
    message: "The request took too long to complete. Please try again.",
    actionHint:
      "If you were generating a thumbnail, check History first to see if it finished.",
    retryable: true,
  },
  DATABASE_ERROR: {
    title: "Service temporarily unavailable",
    message:
      "We could not process your request right now. Please try again shortly.",
    actionHint: null,
    retryable: true,
  },
  INTERNAL_ERROR: {
    title: "Something went wrong",
    message: "An unexpected error occurred. Please try again.",
    actionHint: null,
    retryable: true,
  },
};

function inferCodeFromStatus(status, axiosCode) {
  if (axiosCode === "ECONNABORTED" || axiosCode === "ERR_TIMEOUT") {
    return "TIMEOUT";
  }
  if (!status) {
    return "NETWORK_ERROR";
  }
  if (status === 400) return "VALIDATION_ERROR";
  if (status === 401) return "AUTH_REQUIRED";
  if (status === 403) return "AUTH_REQUIRED";
  if (status === 404) return "NOT_FOUND";
  if (status === 409) return "USER_EXISTS";
  if (status === 429) return "RATE_LIMITED";
  if (status === 502 || status === 503) return "AI_PROVIDER_UNAVAILABLE";
  if (status === 504) return "TIMEOUT";
  return "INTERNAL_ERROR";
}

export function normalizeApiError(error, fallbackMessage = null) {
  if (error?.normalizedError) {
    return error.normalizedError;
  }

  const response = error?.response;
  const status = response?.status ?? null;
  const data = response?.data;
  const rawCode = typeof data?.code === "string" ? data.code : null;
  const code =
    rawCode && CODE_CATALOG[rawCode]
      ? rawCode
      : inferCodeFromStatus(status, error?.code);

  const template = CODE_CATALOG[code] || CODE_CATALOG.INTERNAL_ERROR;

  const rawMessage =
    typeof data?.message === "string" ? data.message.trim() : "";
  const safeServerMessage = !isTechnicalMessage(rawMessage)
    ? rawMessage
    : null;

  const requestId =
    data?.requestId || response?.headers?.["x-request-id"] || null;

  const preferTemplateMessage =
    code === "AI_REGION_UNSUPPORTED" ||
    code === "AI_QUOTA_EXCEEDED" ||
    code === "INTERNAL_ERROR" ||
    code === "DATABASE_ERROR" ||
    code === "NETWORK_ERROR" ||
    code === "TIMEOUT";

  const message = preferTemplateMessage
    ? template.message
    : safeServerMessage || fallbackMessage || template.message;

  return {
    code,
    status,
    title: template.title,
    message,
    actionHint: template.actionHint,
    retryable: template.retryable,
    mayHaveCompletedOnServer:
      code === "TIMEOUT" || code === "NETWORK_ERROR",
    details: data?.details || null,
    requestId,
  };
}
