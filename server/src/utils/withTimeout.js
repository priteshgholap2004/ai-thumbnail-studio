import { AppError } from "./AppError.js";
import { ERROR_CODES } from "./errorCodes.js";

/**
 * Races an async operation against an explicit timeout, aborting an optional
 * AbortController if the deadline expires.
 */
export async function withTimeout(
  fn,
  timeoutMs,
  {
    label = "Upstream service",
    code = ERROR_CODES.AI_PROVIDER_UNAVAILABLE,
  } = {}
) {
  const controller = new AbortController();
  let timer;

  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(
        new AppError(
          504,
          code,
          `${label} timed out. Please try again in a few moments.`
        )
      );
    }, timeoutMs);
  });

  try {
    return await Promise.race([fn(controller.signal), timeoutPromise]);
  } finally {
    clearTimeout(timer);
  }
}
