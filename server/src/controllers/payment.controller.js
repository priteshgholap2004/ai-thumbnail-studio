import mongoose from "mongoose";
import asyncHandler from "../utils/asyncHandler.js";
import User from "../models/User.model.js";
import Subscription from "../models/Subscription.model.js";
import RateLimit from "../models/RateLimit.model.js";
import { consumeRateLimit, getClientIp } from "../utils/rateLimiter.js";
import { AppError } from "../utils/AppError.js";
import { ERROR_CODES } from "../utils/errorCodes.js";
import {
  getPaymentRuntimeFlags,
  getPlanConfig,
  getRazorpayPlanIdForPlan,
  isValidPaidPlan,
} from "../config/plans.config.js";
import {
  assertTestModePaymentConfig,
  getRazorpayClient,
  processWebhookPayload,
  reconcileSubscriptionWithProvider,
  recordVerifiedSubscriptionPaymentAndGrantCredits,
  verifyCheckoutSubscriptionSignature,
  verifyWebhookSignature,
} from "../services/razorpay.service.js";

const ACTIVE_SUBSCRIPTION_STATUSES = [
  "active",
  "renewal_pending",
  "scheduled_cancellation",
];

export const getRazorpayCheckoutConfig = asyncHandler(async (_req, res) => {
  const flags = getPaymentRuntimeFlags();
  return res.status(200).json({
    success: true,
    data: {
      paymentMode: flags.demoPaymentsEnabled ? "demo" : "test",
      demoPaymentsEnabled: flags.demoPaymentsEnabled,
      livePaymentsEnabled: false,
      paymentsEnabled: flags.checkoutEnabled,
      keyId:
        flags.razorpayConfigured && !flags.liveBlocked
          ? String(process.env.RAZORPAY_KEY_ID || "").trim()
          : null,
      totalCount: flags.totalCount,
    },
  });
});

export const createSubscription = asyncHandler(async (req, res) => {
  const userId = req.user.userId;
  const planId = String(req.body?.planId || "")
    .trim()
    .toLowerCase();

  if (!isValidPaidPlan(planId)) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      "Please select a valid paid plan (creator or pro)."
    );
  }

  // Enforce server-side checkout rate limiting against repeated demo/checkout abuse
  const canRateLimit =
    mongoose.connection.readyState === 1 ||
    RateLimit.findOneAndUpdate !== mongoose.Model.findOneAndUpdate;
  if (canRateLimit) {
    const ip = getClientIp(req);
    await consumeRateLimit({
      key: `checkout:user:${userId}`,
      limit: 5,
      windowMs: 15 * 60 * 1000,
      errorMessage:
        "Too many checkout requests for your account. Please wait a few minutes.",
    });
    await consumeRateLimit({
      key: `checkout:ip:${ip}`,
      limit: 15,
      windowMs: 15 * 60 * 1000,
      errorMessage:
        "Too many checkout attempts from this network. Please wait a few minutes.",
    });
  }

  const user = await User.findById(userId).select(
    "_id name email isEmailVerified accountStatus plan"
  );
  if (!user) {
    throw new AppError(404, ERROR_CODES.NOT_FOUND, "User not found.");
  }
  if (user.isEmailVerified !== true) {
    throw new AppError(
      403,
      ERROR_CODES.EMAIL_NOT_VERIFIED,
      "Please verify your email before subscribing."
    );
  }
  if (user.accountStatus === "suspended") {
    throw new AppError(
      403,
      ERROR_CODES.FORBIDDEN,
      "Suspended accounts cannot start subscriptions."
    );
  }

  const flags = assertTestModePaymentConfig({ requirePlans: true });
  const isDemoMode = Boolean(flags.demoPaymentsEnabled);
  const plan = getPlanConfig(planId);
  const razorpayPlanId = getRazorpayPlanIdForPlan(planId) || `plan_test_${planId}`;

  if (isDemoMode) {
    const activeDemo = await Subscription.findOne({
      user: user._id,
      isDemo: true,
      status: { $in: ACTIVE_SUBSCRIPTION_STATUSES },
    });
    if (activeDemo) {
      throw new AppError(
        409,
        ERROR_CODES.VALIDATION_ERROR,
        "You already have an active demo subscription. Cancel or manage it in Billing before trying another demo checkout."
      );
    }
  } else {
    const existingActive = await Subscription.findOne({
      user: user._id,
      isDemo: { $ne: true },
      status: { $in: ACTIVE_SUBSCRIPTION_STATUSES },
    });

    if (existingActive) {
      throw new AppError(
        409,
        ERROR_CODES.VALIDATION_ERROR,
        "You already have an active subscription. Use plan switch or cancellation controls instead."
      );
    }
  }

  // Reuse recent pending_auth checkout attempt for the same plan/mode to prevent duplicate Razorpay subscriptions on double clicks
  const recentPending = await Subscription.findOne({
    user: user._id,
    planId,
    isDemo: isDemoMode,
    status: "pending_auth",
    createdAt: { $gte: new Date(Date.now() - 15 * 60 * 1000) },
  }).sort({ createdAt: -1 });

  if (recentPending) {
    return res.status(200).json({
      success: true,
      reused: true,
      data: {
        subscriptionId: recentPending._id,
        razorpaySubscriptionId: recentPending.razorpaySubscriptionId,
        razorpayKeyId: String(process.env.RAZORPAY_KEY_ID || "").trim(),
        planId: recentPending.planId,
        planName: plan.name,
        amountPaise: plan.pricePaise,
        currency: "INR",
        totalCount: recentPending.totalCount,
        paymentMode: isDemoMode ? "demo" : "test",
        isDemo: isDemoMode,
      },
    });
  }

  const rzp = getRazorpayClient({ requirePlans: true });
  const createdRzpSub = await rzp.subscriptions.create({
    plan_id: razorpayPlanId,
    total_count: flags.totalCount,
    customer_notify: 1,
    notes: {
      userId: String(user._id),
      planId: plan.id,
      mode: isDemoMode ? "demo" : "test",
      ...(isDemoMode ? { isDemo: "true" } : {}),
    },
  });

  const subDoc = await Subscription.create({
    user: user._id,
    planId: plan.id,
    razorpaySubscriptionId: createdRzpSub.id,
    razorpayPlanId,
    status: "pending_auth",
    totalCount: Number(createdRzpSub.total_count || flags.totalCount),
    paidCount: Number(createdRzpSub.paid_count || 0),
    remainingCount: Number(createdRzpSub.remaining_count || flags.totalCount),
    shortUrl: String(createdRzpSub.short_url || ""),
    isDemo: isDemoMode,
    paymentMode: isDemoMode ? "demo" : "test",
  });

  return res.status(201).json({
    success: true,
    data: {
      subscriptionId: subDoc._id,
      razorpaySubscriptionId: subDoc.razorpaySubscriptionId,
      razorpayKeyId: String(process.env.RAZORPAY_KEY_ID || "").trim(),
      planId: subDoc.planId,
      planName: plan.name,
      amountPaise: plan.pricePaise,
      currency: "INR",
      totalCount: subDoc.totalCount,
      paymentMode: isDemoMode ? "demo" : "test",
      isDemo: isDemoMode,
    },
  });
});

export const verifySubscriptionPayment = asyncHandler(async (req, res) => {
  const userId = req.user.userId;
  const {
    razorpay_payment_id: paymentId,
    razorpay_subscription_id: clientSubId,
    razorpay_signature: signature,
  } = req.body || {};

  if (!paymentId || !clientSubId || !signature) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      "Payment ID, subscription ID, and signature are required."
    );
  }

  assertTestModePaymentConfig({ requirePlans: false });

  // Always verify against the server-owned subscription record, never blindly trust client values
  const subDoc = await Subscription.findOne({
    user: userId,
    razorpaySubscriptionId: String(clientSubId).trim(),
  });

  if (!subDoc) {
    throw new AppError(
      404,
      ERROR_CODES.NOT_FOUND,
      "Subscription record not found for your account."
    );
  }

  const sigValid = verifyCheckoutSubscriptionSignature({
    razorpayPaymentId: String(paymentId).trim(),
    razorpaySubscriptionId: subDoc.razorpaySubscriptionId,
    razorpaySignature: String(signature).trim(),
  });

  if (!sigValid) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      "Payment signature verification failed."
    );
  }

  const rzp = getRazorpayClient({ requirePlans: false });
  const [paymentEntity, subEntity] = await Promise.all([
    rzp.payments.fetch(String(paymentId).trim()),
    rzp.subscriptions.fetch(subDoc.razorpaySubscriptionId),
  ]);

  const result = await recordVerifiedSubscriptionPaymentAndGrantCredits({
    subscriptionDoc: subDoc,
    paymentEntity,
    subscriptionEntity: subEntity,
  });

  return res.status(200).json({
    success: true,
    message: result.demoMode
      ? "Test Payment Successful! No real money was deducted, and no additional credits have been allocated."
      : result.deduplicated
        ? "Subscription verified."
        : `Subscription verified and ${result.creditsAllocated} credits added.`,
    data: {
      planId: subDoc.planId,
      demoMode: Boolean(result.demoMode),
      upgraded: !result.demoMode,
      creditsGranted: result.creditsAllocated,
      credits: result.balance,
      deduplicated: result.deduplicated,
      entitlementPeriodStart: result.entitlementPeriodStart,
      entitlementPeriodEnd: result.entitlementPeriodEnd,
    },
  });
});

export const cancelActiveSubscription = asyncHandler(async (req, res) => {
  const userId = req.user.userId;
  const subDoc = await Subscription.findOne({
    user: userId,
    status: { $in: ["active", "renewal_pending"] },
  }).sort({ createdAt: -1 });

  if (!subDoc) {
    throw new AppError(
      404,
      ERROR_CODES.NOT_FOUND,
      "No active subscription found to cancel."
    );
  }

  const rzp = getRazorpayClient({ requirePlans: false });
  const updatedRzp = await rzp.subscriptions.cancel(
    subDoc.razorpaySubscriptionId,
    { cancel_at_cycle_end: 1 }
  );

  await Subscription.updateOne(
    { _id: subDoc._id },
    {
      $set: {
        cancelAtCycleEnd: true,
        status: "scheduled_cancellation",
        cancelledAt: new Date(),
        ...(updatedRzp?.current_end
          ? { currentPeriodEnd: new Date(updatedRzp.current_end * 1000) }
          : {}),
      },
    }
  );

  return res.status(200).json({
    success: true,
    message:
      "Subscription scheduled for cancellation at the end of your current billing period. Current-cycle credits remain usable until the period ends.",
  });
});

export const changeSubscriptionPlan = asyncHandler(async (req, res) => {
  const userId = req.user.userId;
  const targetPlanId = String(req.body?.targetPlanId || "")
    .trim()
    .toLowerCase();

  if (!isValidPaidPlan(targetPlanId)) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      "Select a valid target plan (creator or pro)."
    );
  }

  const subDoc = await Subscription.findOne({
    user: userId,
    status: { $in: ACTIVE_SUBSCRIPTION_STATUSES },
  }).sort({ createdAt: -1 });

  if (!subDoc) {
    throw new AppError(
      404,
      ERROR_CODES.NOT_FOUND,
      "No active subscription found. Please start a new subscription from checkout."
    );
  }

  if (subDoc.planId === targetPlanId) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      `You are already subscribed to the ${targetPlanId} plan.`
    );
  }

  const targetRzpPlanId = getRazorpayPlanIdForPlan(targetPlanId);
  if (!targetRzpPlanId) {
    throw new AppError(
      503,
      ERROR_CODES.SERVICE_UNAVAILABLE,
      "Target Razorpay test plan ID is not configured."
    );
  }

  const rzp = getRazorpayClient({ requirePlans: true });
  try {
    await rzp.subscriptions.update(subDoc.razorpaySubscriptionId, {
      plan_id: targetRzpPlanId,
      schedule_change_at: "cycle_end",
    });

    await Subscription.updateOne(
      { _id: subDoc._id },
      {
        $set: {
          pendingPlanId: targetPlanId,
          scheduledChangeAt: subDoc.currentPeriodEnd || subDoc.nextBillingDate,
        },
      }
    );

    return res.status(200).json({
      success: true,
      message: `Plan switch to ${targetPlanId} scheduled cleanly for the next billing cycle.`,
      data: {
        pendingPlanId: targetPlanId,
        scheduledChangeAt: subDoc.currentPeriodEnd || subDoc.nextBillingDate,
      },
    });
  } catch (err) {
    // Mandate-specific restrictions cannot safely change inline without reauthorization
    return res.status(409).json({
      success: false,
      code: "REAUTHORIZATION_REQUIRED",
      reauthorizationRequired: true,
      message:
        err?.error?.description ||
        "Your current test mandate requires reauthorization to switch plans. Cancel at cycle end and re-subscribe on your next cycle.",
    });
  }
});

export const reconcileMySubscription = asyncHandler(async (req, res) => {
  const { subscriptionId } = req.body || {};
  const query = { user: req.user.userId };
  if (subscriptionId && mongoose.Types.ObjectId.isValid(subscriptionId)) {
    query._id = subscriptionId;
  }

  const subDoc = await Subscription.findOne(query).sort({ createdAt: -1 });
  if (!subDoc) {
    throw new AppError(404, ERROR_CODES.NOT_FOUND, "No subscription found to sync.");
  }

  const result = await reconcileSubscriptionWithProvider(subDoc);
  return res.status(200).json({
    success: true,
    message:
      result.reconciledPayments > 0
        ? `Synchronized ${result.reconciledPayments} verified payment(s).`
        : "Subscription state is up to date.",
    data: result,
  });
});

export const handleRazorpayWebhook = asyncHandler(async (req, res) => {
  const signature = req.headers["x-razorpay-signature"];
  const rawBody = Buffer.isBuffer(req.body)
    ? req.body
    : typeof req.body === "string"
      ? Buffer.from(req.body, "utf8")
      : Buffer.from(JSON.stringify(req.body || {}), "utf8");

  if (
    !verifyWebhookSignature({
      rawBody,
      signature,
    })
  ) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      "Invalid webhook signature."
    );
  }

  let payload;
  try {
    payload = JSON.parse(rawBody.toString("utf8"));
  } catch {
    throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, "Malformed webhook JSON body.");
  }

  const headerEventId = req.headers["x-razorpay-event-id"];
  const derivedHash =
    headerEventId ||
    `${payload?.event || "evt"}:${payload?.payload?.payment?.entity?.id || payload?.payload?.subscription?.entity?.id || payload?.created_at || Date.now()}`;

  const result = await processWebhookPayload({
    eventId: String(derivedHash),
    payload,
  });

  return res.status(200).json({
    success: true,
    ...result,
  });
});
