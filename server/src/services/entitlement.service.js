import User from "../models/User.model.js";
import {
  FEATURE_KEYS,
  FEATURE_LABELS,
  getPlanConfig,
} from "../config/plans.config.js";
import { AppError } from "../utils/AppError.js";
import { ERROR_CODES } from "../utils/errorCodes.js";

export function resolveEffectivePlanId(user, now = new Date()) {
  if (!user) return "free";
  const rawPlan = String(user.plan || "free").toLowerCase();
  if (rawPlan === "free") return "free";

  if (user.entitlementPeriodEnd && new Date(user.entitlementPeriodEnd) <= now) {
    return "free";
  }
  return rawPlan === "creator" || rawPlan === "pro" ? rawPlan : "free";
}

export function getUserFeatureSet(user, now = new Date()) {
  const effectivePlanId = resolveEffectivePlanId(user, now);
  const plan = getPlanConfig(effectivePlanId) || getPlanConfig("free");
  return new Set(plan.features || []);
}

export function hasFeature(user, featureKey, now = new Date()) {
  const features = getUserFeatureSet(user, now);
  return features.has(featureKey);
}

export function getRequiredPlanForFeature(featureKey) {
  for (const planId of ["free", "creator", "pro"]) {
    const plan = getPlanConfig(planId);
    if (plan?.features?.includes(featureKey)) {
      return plan;
    }
  }
  return getPlanConfig("pro");
}

export async function assertUserFeature(userOrId, featureKey) {
  const user =
    typeof userOrId === "string" || !userOrId?.plan
      ? await User.findById(userOrId?._id || userOrId?.userId || userOrId).select(
          "_id plan entitlementPeriodEnd"
        )
      : userOrId;

  if (!user) {
    throw new AppError(404, ERROR_CODES.NOT_FOUND, "User not found.");
  }

  if (!hasFeature(user, featureKey)) {
    const requiredPlan = getRequiredPlanForFeature(featureKey);
    const label = FEATURE_LABELS[featureKey] || featureKey;
    throw new AppError(
      403,
      ERROR_CODES.FORBIDDEN,
      `${label} requires the ${requiredPlan.name} plan or higher.`,
      {
        details: {
          feature: featureKey,
          requiredPlan: requiredPlan.id,
          requiredPlanName: requiredPlan.name,
        },
      }
    );
  }

  return user;
}

export { FEATURE_KEYS };
