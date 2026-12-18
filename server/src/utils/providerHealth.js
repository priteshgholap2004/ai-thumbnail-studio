/**
 * Lightweight per-instance provider cooldown tracker to avoid hammering
 * providers that recently returned hard quota/region errors.
 */
const cooldownUntil = new Map();

export function isProviderInCooldown(providerName) {
  const until = cooldownUntil.get(providerName);
  if (!until) return false;
  if (Date.now() >= until) {
    cooldownUntil.delete(providerName);
    return false;
  }
  return true;
}

export function markProviderCooldown(providerName, durationMs = 60_000) {
  cooldownUntil.set(providerName, Date.now() + durationMs);
}

export function clearProviderCooldown(providerName) {
  cooldownUntil.delete(providerName);
}

export function getProviderHealthStatus() {
  const now = Date.now();
  const providers = ["groq", "cloudflare", "gemini", "gemini-region"];
  const status = {};
  for (const name of providers) {
    const until = cooldownUntil.get(name);
    if (until && now < until) {
      status[name] = {
        healthy: false,
        cooldownSecondsRemaining: Math.ceil((until - now) / 1000),
      };
    } else {
      if (until) cooldownUntil.delete(name);
      status[name] = {
        healthy: true,
        cooldownSecondsRemaining: 0,
      };
    }
  }
  return status;
}
