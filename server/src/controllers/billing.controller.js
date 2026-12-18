import asyncHandler from "../utils/asyncHandler.js";
import User from "../models/User.model.js";
import Subscription from "../models/Subscription.model.js";
import Payment from "../models/Payment.model.js";
import { AppError } from "../utils/AppError.js";
import { ERROR_CODES } from "../utils/errorCodes.js";
import {
  getPlanConfig,
  getPublicPlansCatalog,
} from "../config/plans.config.js";
import {
  getUserCreditSummary,
  reconcileFreeMonthlyCredits,
} from "../services/credit.service.js";
import {
  getUserFeatureSet,
  resolveEffectivePlanId,
} from "../services/entitlement.service.js";

export const getBillingSummary = asyncHandler(async (req, res) => {
  const userId = req.user.userId;

  await reconcileFreeMonthlyCredits(userId).catch(() => null);

  const user = await User.findById(userId).select(
    "_id name email credits plan accountStatus entitlementPeriodStart entitlementPeriodEnd nextFreeCreditAt createdAt"
  );

  if (!user) {
    throw new AppError(404, ERROR_CODES.NOT_FOUND, "User not found.");
  }

  const effectivePlanId = resolveEffectivePlanId(user);
  const currentPlan = getPlanConfig(effectivePlanId) || getPlanConfig("free");
  const features = Array.from(getUserFeatureSet(user));

  const [subscription, creditSummary, payments] = await Promise.all([
    Subscription.findOne({ user: user._id }).sort({ createdAt: -1 }),
    getUserCreditSummary(user._id, 50),
    Payment.find({ user: user._id }).sort({ createdAt: -1 }).limit(30),
  ]);

  const catalog = getPublicPlansCatalog();

  return res.status(200).json({
    success: true,
    data: {
      account: {
        id: user._id,
        name: user.name,
        email: user.email,
        credits: user.credits,
        plan: effectivePlanId,
        planName: currentPlan.name,
        monthlyAllocation: currentPlan.monthlyCredits,
        priceInr: currentPlan.priceInr,
        accountStatus: user.accountStatus || "active",
        entitlementPeriodStart: user.entitlementPeriodStart || null,
        entitlementPeriodEnd: user.entitlementPeriodEnd || null,
        nextFreeCreditAt: user.nextFreeCreditAt || null,
        features,
      },
      subscription: subscription || null,
      creditsSummary: {
        available: user.credits,
        monthlyAllocation: currentPlan.monthlyCredits,
        totalReceived: creditSummary.totalReceived,
        totalConsumed: creditSummary.totalConsumed,
        transactions: creditSummary.transactions,
      },
      payments: payments || [],
      catalog,
    },
  });
});
