const SENSITIVE_KEY_PATTERN =
  /pass(word)?|confirm|token|secret|cookie|authorization|api[_-]?key|credential|mongodb_uri|smtp|google_script|cloudinary|hf_api|groq|cloudflare|account_?id/i;

export function redactString(input) {
  if (typeof input !== "string") return input;

  return input
    .replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, "Bearer [REDACTED]")
    .replace(
      /(mongodb(?:\+srv)?:\/\/)([^:@\s]+):([^@\s]+)@/gi,
      "$1[REDACTED]:[REDACTED]@"
    )
    .replace(/([?&](?:key|api_key|token|secret)=)[^&\s]+/gi, "$1[REDACTED]")
    .replace(/(AIza[0-9A-Za-z_-]{10,})/g, "[REDACTED_GOOGLE_KEY]")
    .replace(/(gsk_[0-9A-Za-z_-]{10,})/g, "[REDACTED_GROQ_KEY]")
    .replace(/(hf_[0-9A-Za-z]{10,})/g, "[REDACTED_HF_KEY]");
}

export function redactValue(value, depth = 0, seen = new WeakSet()) {
  if (value == null) return value;
  if (typeof value === "string") return redactString(value);
  if (typeof value !== "object") return value;
  if (depth > 4) return "[Truncated]";
  if (seen.has(value)) return "[Circular]";
  seen.add(value);

  if (Array.isArray(value)) {
    return value.map((item) => redactValue(item, depth + 1, seen));
  }

  if (value instanceof Error) {
    return {
      name: value.name,
      message: redactString(value.message || ""),
      code: value.code,
      status: value.status || value.statusCode,
      stack: redactString(value.stack || ""),
      ...(value.cause
        ? { cause: redactValue(value.cause, depth + 1, seen) }
        : {}),
    };
  }

  const out = {};
  for (const [key, val] of Object.entries(value)) {
    if (SENSITIVE_KEY_PATTERN.test(key)) {
      out[key] = "[REDACTED]";
    } else {
      out[key] = redactValue(val, depth + 1, seen);
    }
  }
  return out;
}
