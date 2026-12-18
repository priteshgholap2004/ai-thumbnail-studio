import crypto from "crypto";
import Razorpay from "razorpay";
import User from "../models/User.model.js";
import Subscription from "../models/Subscription.model.js";
import Payment from "../models/Payment.model.js";
import WebhookEvent from "../models/WebhookEvent.model.js";
import {
  getPaymentRuntimeFlags,
  getPlanConfig,
  getRazorpayPlanIdForPlan,
} from "../config/plans.config.js";
import {
  addCalendarMonthWithAnchor,
  applyCreditDelta,
  resetMonthlyCreditsForCycle,
} from "./credit.service.js";
import { PLAN_DEFINITIONS } from "../config/plans.config.js";
import { AppError } from "../utils/AppError.js";
import { ERROR_CODES } from "../utils/errorCodes.js";

let clientOverride = null;

export function setRazorpayClientOverride(mockClient) {
  clientOverride = mockClient;
}

export function assertTestModePaymentConfig({ requirePlans = true } = {}) {
  const flags = getPaymentRuntimeFlags();

  if (flags.liveBlocked) {
    throw new AppError(
      403,
      ERROR_CODES.FORBIDDEN,
      "Live payments are strictly disabled in this environment. Only Razorpay Test Mode is permitted."
    );
  }

  if (!flags.demoPaymentsEnabled && !flags.paymentsEnabled) {
    throw new AppError(
      503,
      ERROR_CODES.SERVICE_UNAVAILABLE,
      "Test checkout is not configured yet. Enable DEMO_PAYMENTS_ENABLED=true or PAYMENTS_ENABLED=true with Razorpay Test credentials."
    );
  }

  if (!flags.razorpayConfigured && !clientOverride) {
    throw new AppError(
      503,
      ERROR_CODES.SERVICE_UNAVAILABLE,
      "Test checkout is not configured yet. Provide valid rzp_test_ API credentials."
    );
  }

  if (requirePlans && (!flags.creatorPlanConfigured || !flags.proPlanConfigured) && !clientOverride) {
    throw new AppError(
      503,
      ERROR_CODES.SERVICE_UNAVAILABLE,
      "Razorpay test plan IDs are not configured yet. Run npm run razorpay:setup-plans first."
    );
  }

  return flags;
}

export function getRazorpayClient({ requirePlans = false } = {}) {
  assertTestModePaymentConfig({ requirePlans });
  if (clientOverride) return clientOverride;

  const keyId = String(process.env.RAZORPAY_KEY_ID || "").trim();
  const keySecret = String(process.env.RAZORPAY_KEY_SECRET || "").trim();
  if (!keyId.startsWith("rzp_test_")) {
    throw new AppError(
      403,
      ERROR_CODES.FORBIDDEN,
      "Only Razorpay test key IDs (rzp_test_*) are permitted."
    );
  }
  return new Razorpay({ key_id: keyId, key_secret: keySecret });
}

function timingSafeHexCompare(a, b) {
  const bufA = Buffer.from(String(a || ""), "utf8");
  const bufB = Buffer.from(String(b || ""), "utf8");
  if (bufA.length === 0 || bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Verifies official Razorpay Subscriptions Checkout signature:
 * HMAC_SHA256(razorpay_payment_id + "|" + razorpay_subscription_id, RAZORPAY_KEY_SECRET)
 */
export function verifyCheckoutSubscriptionSignature({
  razorpayPaymentId,
  razorpaySubscriptionId,
  razorpaySignature,
  keySecret = process.env.RAZORPAY_KEY_SECRET,
}) {
  if (!razorpayPaymentId || !razorpaySubscriptionId || !razorpaySignature || !keySecret) {
    return false;
  }
  const expected = crypto
    .createHmac("sha256", String(keySecret))
    .update(`${razorpayPaymentId}|${razorpaySubscriptionId}`)
    .digest("hex");

  return timingSafeHexCompare(expected, razorpaySignature);
}

/**
 * Verifies Razorpay Webhook signature using unmodified raw request body Buffer/string.
 */
export function verifyWebhookSignature({
  rawBody,
  signature,
  webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET,
}) {
  if (!rawBody || !signature || !webhookSecret) return false;
  const payload = Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(String(rawBody), "utf8");
  const expected = crypto
    .createHmac("sha256", String(webhookSecret))
    .update(payload)
    .digest("hex");

  return timingSafeHexCompare(expected, signature);
}

export function mapRazorpayStatusToInternal(rzpStatus, currentInternalStatus = null) {
  const s = String(rzpStatus || "").toLowerCase();
  switch (s) {
    case "created":
    case "authenticated":
      return currentInternalStatus === "active" ? "active" : "pending_auth";
    case "active":
      return currentInternalStatus === "scheduled_cancellation"
        ? "scheduled_cancellation"
        : "active";
    case "pending":
      return "renewal_pending";
    case "halted":
      return "halted";
    case "cancelled":
      return "cancelled";
    case "completed":
      return "completed";
    case "paused":
      return "paused";
    default:
      return currentInternalStatus || "pending_auth";
  }
}

export function epochToDate(epochSeconds) {
  if (!epochSeconds || !Number.isFinite(Number(epochSeconds))) return null;
  return new Date(Number(epochSeconds) * 1000);
}

function buildBillingPeriodBounds(subEntity, now = new Date()) {
  const start =
    epochToDate(subEntity?.current_start) ||
    new Date(now);
  const end =
    epochToDate(subEntity?.current_end) ||
    addCalendarMonthWithAnchor(start, start.getUTCDate());
  const nextCharge = epochToDate(subEntity?.charge_at) || end;
  return { start, end, nextCharge };
}

/**
 * Grants subscription credits and activates entitlement ONLY after validating amount, currency,
 * ownership, and payment capture status. Fully idempotent across verify callback + webhooks.
 */
export async function recordVerifiedSubscriptionPaymentAndGrantCredits({
  subscriptionDoc,
  paymentEntity,
  subscriptionEntity = null,
}) {
  if (!subscriptionDoc || !paymentEntity?.id) {
    throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, "Missing subscription or payment data.");
  }

  const plan = getPlanConfig(subscriptionDoc.planId);
  if (!plan || plan.pricePaise <= 0) {
    throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, "Invalid paid subscription plan.");
  }

  // Validate payment details strictly (never credit mandate auth micro-charges or wrong currency/amount)
  if (String(paymentEntity.currency || "").toUpperCase() !== "INR") {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      "Unexpected payment currency for INR subscription."
    );
  }

  const amountPaise = Number(paymentEntity.amount || 0);
  if (amountPaise !== plan.pricePaise) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      `Payment amount (${amountPaise} paise) does not match ${plan.name} plan price (${plan.pricePaise} paise).`
    );
  }

  if (
    paymentEntity.subscription_id &&
    String(paymentEntity.subscription_id) !== String(subscriptionDoc.razorpaySubscriptionId)
  ) {
    throw new AppError(
      403,
      ERROR_CODES.FORBIDDEN,
      "Payment does not belong to the expected subscription."
    );
  }

  const statusLower = String(paymentEntity.status || "").toLowerCase();
  if (statusLower !== "captured") {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      "Payment has not been captured yet. Credits are added only after captured payment."
    );
  }

  const now = new Date();
  const runtimeFlags = getPaymentRuntimeFlags();
  const isDemoTransaction = Boolean(
    subscriptionDoc.isDemo ||
      subscriptionDoc.paymentMode === "demo" ||
      paymentEntity?.notes?.isDemo === "true" ||
      runtimeFlags.demoPaymentsEnabled
  );
  const { start, end, nextCharge } = buildBillingPeriodBounds(subscriptionEntity, now);
  const billingPeriodKey = `${subscriptionDoc.razorpaySubscriptionId}:${start.toISOString().slice(0, 10)}`;
  const paymentIdStr = String(paymentEntity.id);
  const txPaymentMode = isDemoTransaction ? "demo" : "test";

  // Upsert payment idempotently (demo transactions always remain isDemo=true, creditsGranted=0)
  let paymentDoc = await Payment.findOne({ razorpayPaymentId: paymentIdStr });
  const alreadyRecordedDemo = Boolean(paymentDoc && isDemoTransaction);
  if (!paymentDoc) {
    try {
      paymentDoc = await Payment.create({
        user: subscriptionDoc.user,
        subscription: subscriptionDoc._id,
        planId: plan.id,
        razorpayPaymentId: paymentIdStr,
        razorpaySubscriptionId: subscriptionDoc.razorpaySubscriptionId,
        amountPaise,
        currency: "INR",
        status: "captured",
        billingPeriodStart: start,
        billingPeriodEnd: end,
        billingPeriodKey,
        creditsGranted: 0,
        creditAllocated: false,
        isDemo: isDemoTransaction,
        paymentMode: txPaymentMode,
        verifiedAt: now,
      });
    } catch (err) {
      if (err?.code === 11000) {
        paymentDoc = await Payment.findOne({ razorpayPaymentId: paymentIdStr });
      } else {
        throw err;
      }
    }
  }

  // Update Subscription period & status cleanly
  const updatedSubStatus = subscriptionDoc.cancelAtCycleEnd
    ? "scheduled_cancellation"
    : "active";

  await Subscription.updateOne(
    { _id: subscriptionDoc._id },
    {
      $set: {
        status: updatedSubStatus,
        isDemo: isDemoTransaction || Boolean(subscriptionDoc.isDemo),
        paymentMode: isDemoTransaction ? "demo" : subscriptionDoc.paymentMode || "test",
        currentPeriodStart: start,
        currentPeriodEnd: end,
        nextBillingDate: nextCharge,
        paidCount:
          Number(subscriptionEntity?.paid_count ?? subscriptionDoc.paidCount) || 1,
        remainingCount: Number(
          subscriptionEntity?.remaining_count ?? subscriptionDoc.remainingCount
        ),
      },
    }
  );

  // HARD SECURITY GUARANTEE: Demo transactions MUST NEVER upgrade user plan,
  // grant credits, unlock features, or alter entitlement/monthly-free dates.
  if (isDemoTransaction) {
    const currentUser = await User.findById(subscriptionDoc.user).select("credits plan");
    return {
      payment: paymentDoc,
      demoMode: true,
      creditsAllocated: 0,
      deduplicated: alreadyRecordedDemo,
      balance: currentUser?.credits ?? null,
      entitlementPeriodStart: start,
      entitlementPeriodEnd: end,
    };
  }

  // Activate non-demo paid plan & reset monthly credits cleanly for the new cycle (no rollover across months)
  const creditRes = await resetMonthlyCreditsForCycle({
    userId: subscriptionDoc.user,
    targetCredits: plan.monthlyCredits,
    allocationType: "subscription_allocation",
    referenceId: billingPeriodKey,
    description: `${plan.name} monthly subscription credits (${start.toISOString().slice(0, 7)})`,
    expireDescription: `Previous monthly credits expired before ${plan.name} cycle (${start.toISOString().slice(0, 7)})`,
    expireKey: `sub_expire:${paymentIdStr}`,
    grantKey: `sub_charge:${paymentIdStr}`,
    subscriptionId: subscriptionDoc._id,
    paymentId: paymentDoc?._id || null,
    setUserFields: {
      plan: plan.id,
      entitlementPeriodStart: start,
      entitlementPeriodEnd: end,
    },
  });

  if (paymentDoc && !paymentDoc.creditAllocated) {
    await Payment.updateOne(
      { _id: paymentDoc._id, creditAllocated: false },
      {
        $set: {
          creditsGranted: plan.monthlyCredits,
          creditAllocated: true,
          status: "captured",
          verifiedAt: now,
        },
      }
    ).catch(() => {});
  }

  return {
    payment: paymentDoc,
    demoMode: false,
    creditsAllocated: plan.monthlyCredits,
    deduplicated: Boolean(creditRes.duplicate),
    balance: creditRes.balance,
    entitlementPeriodStart: start,
    entitlementPeriodEnd: end,
  };
}

/**
 * Syncs terminal/inactive Razorpay states and downgrades user to Free if period expired,
 * resetting to the Free plan monthly allowance once the paid cycle ends.
 */
async function syncUserEntitlementOnSubscriptionChange(subDoc, subEntity, now = new Date()) {
  if (!subDoc) return;
  const { start, end, nextCharge } = buildBillingPeriodBounds(subEntity, now);
  const effectiveEnd = subEntity?.current_end ? end : subDoc.currentPeriodEnd;
  const nextInternalStatus = mapRazorpayStatusToInternal(
    subEntity?.status,
    subDoc.status
  );

  const patch = {
    status: nextInternalStatus,
    ...(subEntity?.current_start ? { currentPeriodStart: start } : {}),
    ...(effectiveEnd ? { currentPeriodEnd: effectiveEnd } : {}),
    ...(subEntity?.charge_at ? { nextBillingDate: nextCharge } : {}),
  };

  if (nextInternalStatus === "cancelled") {
    patch.cancelledAt = subDoc.cancelledAt || now;
  }

  await Subscription.updateOne({ _id: subDoc._id }, { $set: patch });

  // Never let demo subscription cancellations/completions/halts overwrite a real user's plan or free cycle dates
  if (subDoc.isDemo || subDoc.paymentMode === "demo") {
    return;
  }

  const stillWithinPaidWindow =
    effectiveEnd && new Date(effectiveEnd) > now && nextInternalStatus !== "halted";

  if (
    ["cancelled", "completed", "halted"].includes(nextInternalStatus) &&
    !stillWithinPaidWindow
  ) {
    const user = await User.findById(subDoc.user).select(
      "_id createdAt freeCycleAnchorDay"
    );
    const anchor =
      user?.freeCycleAnchorDay ||
      new Date(user?.createdAt || now).getUTCDate();
    const nextFreeAt = addCalendarMonthWithAnchor(now, anchor);
    const cycleTag = now.toISOString().slice(0, 10);

    await resetMonthlyCreditsForCycle({
      userId: subDoc.user,
      targetCredits: PLAN_DEFINITIONS.free.monthlyCredits,
      allocationType: "monthly_free_allocation",
      referenceId: `sub_end_reset:${subDoc._id}:${cycleTag}`,
      description: `Free Plan monthly reset after subscription ended (${now.toISOString().slice(0, 7)})`,
      expireDescription: `Unused subscription credits expired at cycle end (${cycleTag})`,
      expireKey: `sub_end_expire:${subDoc._id}:${cycleTag}`,
      grantKey: `sub_end_free:${subDoc._id}:${cycleTag}`,
      setUserFields: {
        plan: "free",
        freeCycleAnchorDay: anchor,
        nextFreeCreditAt: nextFreeAt,
      },
    });
  }
}

export async function processWebhookPayload({
  eventId,
  payload,
  client = null,
}) {
  const eventType = String(payload?.event || "unknown");
  const subEntity = payload?.payload?.subscription?.entity || null;
  const payEntity = payload?.payload?.payment?.entity || null;
  const refundEntity = payload?.payload?.refund?.entity || null;

  const rzpSubId =
    subEntity?.id || payEntity?.subscription_id || null;
  const rzpPayId =
    payEntity?.id || refundEntity?.payment_id || null;

  // Deduplicate cleanly via WebhookEvent unique providerEventId
  let eventDoc = await WebhookEvent.findOne({ providerEventId: eventId });
  if (eventDoc && eventDoc.status === "processed") {
    return { received: true, deduplicated: true, eventType };
  }

  if (!eventDoc) {
    try {
      eventDoc = await WebhookEvent.create({
        providerEventId: eventId,
        eventType,
        status: "processing",
        attempts: 1,
        relatedSubscriptionId: rzpSubId,
        relatedPaymentId: rzpPayId,
      });
    } catch (err) {
      if (err?.code === 11000) {
        const raced = await WebhookEvent.findOne({ providerEventId: eventId });
        if (raced?.status === "processed") {
          return { received: true, deduplicated: true, eventType };
        }
        eventDoc = raced;
      } else {
        throw err;
      }
    }
  } else {
    await WebhookEvent.updateOne(
      { _id: eventDoc._id },
      { $set: { status: "processing" }, $inc: { attempts: 1 } }
    );
  }

  try {
    const subDoc = rzpSubId
      ? await Subscription.findOne({ razorpaySubscriptionId: rzpSubId })
      : null;

    if (eventType === "subscription.charged" && subDoc && payEntity) {
      await recordVerifiedSubscriptionPaymentAndGrantCredits({
        subscriptionDoc: subDoc,
        paymentEntity: payEntity,
        subscriptionEntity: subEntity,
      });
    } else if (
      [
        "subscription.authenticated",
        "subscription.activated",
        "subscription.updated",
        "subscription.pending",
        "subscription.halted",
        "subscription.cancelled",
        "subscription.completed",
        "subscription.paused",
        "subscription.resumed",
      ].includes(eventType) &&
      subDoc
    ) {
      // Handle plan change applied by Razorpay if scheduled plan switched
      if (subEntity?.plan_id && subEntity.plan_id !== subDoc.razorpayPlanId) {
        const nextPlanId =
          subEntity.plan_id === getRazorpayPlanIdForPlan("pro")
            ? "pro"
            : subEntity.plan_id === getRazorpayPlanIdForPlan("creator")
              ? "creator"
              : subDoc.planId;
        await Subscription.updateOne(
          { _id: subDoc._id },
          {
            $set: {
              planId: nextPlanId,
              razorpayPlanId: subEntity.plan_id,
              pendingPlanId: null,
            },
          }
        );
        subDoc.planId = nextPlanId;
      }
      await syncUserEntitlementOnSubscriptionChange(subDoc, subEntity);
    } else if (eventType === "payment.failed" && payEntity?.id) {
      const existingPayment = await Payment.findOne({
        razorpayPaymentId: payEntity.id,
      });
      if (!existingPayment && subDoc) {
        const isDemoSub = Boolean(
          subDoc.isDemo ||
            subDoc.paymentMode === "demo" ||
            getPaymentRuntimeFlags().demoPaymentsEnabled
        );
        await Payment.create({
          user: subDoc.user,
          subscription: subDoc._id,
          planId: subDoc.planId,
          razorpayPaymentId: payEntity.id,
          razorpaySubscriptionId: rzpSubId,
          amountPaise: Number(payEntity.amount || 0),
          currency: String(payEntity.currency || "INR").toUpperCase(),
          status: "failed",
          creditsGranted: 0,
          creditAllocated: false,
          isDemo: isDemoSub,
          paymentMode: isDemoSub ? "demo" : "test",
          failureReason: String(
            payEntity.error_description || "Payment failed"
          ).slice(0, 240),
        }).catch(() => {});
      }
      if (subDoc && subDoc.status !== "active") {
        await Subscription.updateOne(
          { _id: subDoc._id },
          { $set: { status: "payment_failed" } }
        );
      }
    } else if (
      (eventType === "refund.processed" || eventType === "payment.refunded") &&
      rzpPayId
    ) {
      const existingPayment = await Payment.findOne({
        razorpayPaymentId: rzpPayId,
      });
      if (existingPayment) {
        await Payment.updateOne(
          { _id: existingPayment._id },
          { $set: { status: "refunded" } }
        );
        if (
          !existingPayment.isDemo &&
          existingPayment.paymentMode !== "demo" &&
          existingPayment.creditAllocated &&
          existingPayment.creditsGranted > 0
        ) {
          const payer = await User.findById(existingPayment.user).select("credits");
          const reversible = Math.min(
            Number(payer?.credits || 0),
            Number(existingPayment.creditsGranted || 0)
          );
          if (reversible > 0) {
            await applyCreditDelta({
              userId: existingPayment.user,
              type: "payment_reversal",
              delta: -reversible,
              referenceId: existingPayment.razorpayPaymentId,
              subscriptionId: existingPayment.subscription,
              paymentId: existingPayment._id,
              description: `Credit reversal for refunded test payment ${existingPayment.razorpayPaymentId}`,
              idempotencyKey: `refund_rev:${existingPayment.razorpayPaymentId}`,
            }).catch(() => {});
          }
        }
      }
    }

    await WebhookEvent.updateOne(
      { _id: eventDoc._id },
      {
        $set: {
          status: subDoc || existingEventHandled(eventType) ? "processed" : "ignored",
          processedAt: new Date(),
          lastError: "",
        },
      }
    );

    return { received: true, deduplicated: false, eventType };
  } catch (err) {
    await WebhookEvent.updateOne(
      { _id: eventDoc._id },
      {
        $set: {
          status: "failed",
          lastError: String(err?.message || "Webhook processing failed").slice(0, 240),
        },
      }
    ).catch(() => {});
    throw err;
  }

  function existingEventHandled(type) {
    return type === "payment.failed" || type === "refund.processed" || type === "payment.refunded";
  }
  // Keep reference clean if reconciliation helper needs optional client
  void client;
}

export async function reconcileSubscriptionWithProvider(subDoc, client = null) {
  if (!subDoc?.razorpaySubscriptionId) {
    throw new AppError(404, ERROR_CODES.NOT_FOUND, "Subscription not found.");
  }

  const rzp = client || getRazorpayClient({ requirePlans: false });
  const rzpSub = await rzp.subscriptions.fetch(subDoc.razorpaySubscriptionId);
  await syncUserEntitlementOnSubscriptionChange(subDoc, rzpSub);

  let reconciledPayments = 0;
  if (typeof rzp.invoices?.all === "function") {
    const invoicesRes = await rzp.invoices.all({
      subscription_id: subDoc.razorpaySubscriptionId,
    });
    const invoices = Array.isArray(invoicesRes?.items) ? invoicesRes.items : [];
    for (const inv of invoices) {
      if (inv?.status === "paid" && inv?.payment_id) {
        const payEntity = await rzp.payments.fetch(inv.payment_id);
        const plan = getPlanConfig(subDoc.planId);
        if (
          payEntity &&
          payEntity.status === "captured" &&
          Number(payEntity.amount) === Number(plan?.pricePaise)
        ) {
          const res = await recordVerifiedSubscriptionPaymentAndGrantCredits({
            subscriptionDoc: subDoc,
            paymentEntity: payEntity,
            subscriptionEntity: rzpSub,
          });
          if (!res.deduplicated) {
            reconciledPayments += 1;
          }
        }
      }
    }
  }

  const refreshed = await Subscription.findById(subDoc._id);
  return {
    subscription: refreshed || subDoc,
    reconciledPayments,
  };
}
