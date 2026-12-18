import { sanitizeInternalRedirect } from "./checkoutRedirect";

const PENDING_VERIFICATION_KEY = "png-studios-pending-verification";

export function maskEmailClient(email) {
  if (typeof email !== "string") return "";
  const normalized = email.trim().toLowerCase();
  const [local, domain] = normalized.split("@");
  if (!local || !domain) return "";
  if (local.length <= 2) {
    return `${local[0]}***@${domain}`;
  }
  return `${local.slice(0, 2)}***${local.slice(-1)}@${domain}`;
}

/**
 * Stores non-sensitive pending verification metadata (never passwords or OTPs).
 */
export function savePendingVerification({
  email,
  maskedEmail,
  resendCooldownSeconds = 60,
  mode = "register",
  redirect = null,
}) {
  if (!email) return;
  const safeRedirect = sanitizeInternalRedirect(redirect);
  const payload = {
    email: email.trim().toLowerCase(),
    maskedEmail: maskedEmail || maskEmailClient(email),
    resendAvailableAt: Date.now() + resendCooldownSeconds * 1000,
    mode,
    redirect: safeRedirect,
  };
  try {
    window.sessionStorage.setItem(
      PENDING_VERIFICATION_KEY,
      JSON.stringify(payload)
    );
  } catch {
    // Ignore storage errors in restricted browsing contexts
  }
}

export function loadPendingVerification() {
  try {
    const raw = window.sessionStorage.getItem(PENDING_VERIFICATION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.email) return null;
    return {
      email: parsed.email,
      maskedEmail: parsed.maskedEmail || maskEmailClient(parsed.email),
      resendAvailableAt: Number(parsed.resendAvailableAt) || 0,
      mode: parsed.mode === "login" ? "login" : "register",
      redirect: sanitizeInternalRedirect(parsed.redirect),
    };
  } catch {
    return null;
  }
}

export function clearPendingVerification() {
  try {
    window.sessionStorage.removeItem(PENDING_VERIFICATION_KEY);
  } catch {
    // Ignore storage errors
  }
}
