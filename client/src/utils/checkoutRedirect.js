const CHECKOUT_INTENT_KEY = "png-studios-checkout-intent";
const INTENT_MAX_AGE_MS = 2 * 60 * 60 * 1000;

const ALLOWED_REDIRECT_PATHS = new Set([
  "/workspace",
  "/checkout",
  "/pricing",
  "/admin",
]);

export function isValidPaidPlanId(planId) {
  return planId === "creator" || planId === "pro";
}

/**
 * Validates and normalizes an internal post-auth redirect URL against an explicit allowlist.
 * Rejects protocol-relative URLs (//evil.com), external domains, backslashes, and unsafe schemes.
 */
export function sanitizeInternalRedirect(raw) {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (!trimmed.startsWith("/")) return null;
  if (trimmed.startsWith("//") || trimmed.startsWith("/\\") || trimmed.includes("\\")) {
    return null;
  }

  // Disallow control characters or embedded schemes before host
  if (/[\r\n\t]/.test(trimmed)) return null;

  try {
    const parsed = new URL(trimmed, "https://pngstudios.local");
    if (parsed.origin !== "https://pngstudios.local") {
      return null;
    }

    const pathname = parsed.pathname.replace(/\/+$/, "") || "/";
    const isAllowedPrefix =
      ALLOWED_REDIRECT_PATHS.has(pathname) || pathname.startsWith("/admin/");

    if (!isAllowedPrefix) {
      return null;
    }

    if (pathname === "/checkout") {
      const plan = String(parsed.searchParams.get("plan") || "")
        .trim()
        .toLowerCase();
      if (!isValidPaidPlanId(plan)) {
        return "/pricing";
      }
      return `/checkout?plan=${encodeURIComponent(plan)}`;
    }

    return `${pathname}${parsed.search}`;
  } catch {
    return null;
  }
}

export function extractCheckoutPlanFromRedirect(redirectPath) {
  const safe = sanitizeInternalRedirect(redirectPath);
  if (!safe || !safe.startsWith("/checkout")) return null;
  try {
    const parsed = new URL(safe, "https://pngstudios.local");
    const plan = parsed.searchParams.get("plan");
    return isValidPaidPlanId(plan) ? plan : null;
  } catch {
    return null;
  }
}

export function saveCheckoutIntent(planId) {
  if (!isValidPaidPlanId(planId)) return;
  if (typeof window === "undefined" || !window.sessionStorage) return;
  try {
    window.sessionStorage.setItem(
      CHECKOUT_INTENT_KEY,
      JSON.stringify({ plan: planId, createdAt: Date.now() })
    );
  } catch {
    // Ignore storage restrictions cleanly
  }
}

export function loadCheckoutIntent() {
  if (typeof window === "undefined" || !window.sessionStorage) return null;
  try {
    const raw = window.sessionStorage.getItem(CHECKOUT_INTENT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!isValidPaidPlanId(parsed?.plan)) return null;
    if (Date.now() - Number(parsed.createdAt || 0) > INTENT_MAX_AGE_MS) {
      window.sessionStorage.removeItem(CHECKOUT_INTENT_KEY);
      return null;
    }
    return parsed.plan;
  } catch {
    return null;
  }
}

export function clearCheckoutIntent() {
  if (typeof window === "undefined" || !window.sessionStorage) return;
  try {
    window.sessionStorage.removeItem(CHECKOUT_INTENT_KEY);
  } catch {
    // Ignore
  }
}

export function resolvePostAuthDestination(
  rawQueryRedirect,
  routeStateRedirect = null,
  fallback = "/workspace"
) {
  const safeQuery = sanitizeInternalRedirect(rawQueryRedirect);
  if (safeQuery) return safeQuery;

  const safeState = sanitizeInternalRedirect(routeStateRedirect);
  if (safeState) return safeState;

  const storedPlan = loadCheckoutIntent();
  if (storedPlan) {
    return `/checkout?plan=${encodeURIComponent(storedPlan)}`;
  }

  return fallback;
}
