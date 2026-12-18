import User from "../models/User.model.js";
import Subscription from "../models/Subscription.model.js";
import CreditTransaction from "../models/CreditTransaction.model.js";
import { PLAN_DEFINITIONS } from "../config/plans.config.js";
import { AppError } from "../utils/AppError.js";
import { ERROR_CODES } from "../utils/errorCodes.js";

const FREE_MONTHLY_CREDITS = PLAN_DEFINITIONS.free.monthlyCredits;
const MAX_CATCHUP_CYCLES = 24;

/**
 * Adds one calendar month while preserving the user's original anniversary day
 * (clamped safely to the destination month's last day, e.g. Jan 31 -> Feb 28/29 -> Mar 31).
 */
export function addCalendarMonthWithAnchor(sourceDate, anchorDay) {
  const base = new Date(sourceDate);
  const targetYear = base.getUTCFullYear();
  const nextMonthIndex = base.getUTCMonth() + 1;
  const normalizedYear = targetYear + Math.floor(nextMonthIndex / 12);
  const normalizedMonth = nextMonthIndex % 12;

  const daysInDestMonth = new Date(
    Date.UTC(normalizedYear, normalizedMonth + 1, 0)
  ).getUTCDate();
  const safeDay = Math.min(
    Math.max(1, Number(anchorDay) || base.getUTCDate()),
    daysInDestMonth
  );

  return new Date(
    Date.UTC(
      normalizedYear,
      normalizedMonth,
      safeDay,
      base.getUTCHours(),
      base.getUTCMinutes(),
      base.getUTCSeconds(),
      base.getUTCMilliseconds()
    )
  );
}

/**
 * Atomically applies a credit change and writes an immutable ledger record.
 * Guards against concurrent balance races, negative balances, and duplicate idempotencyKeys.
 */
export async function applyCreditDelta({
  userId,
  type,
  delta,
  referenceId = null,
  subscriptionId = null,
  paymentId = null,
  description,
  idempotencyKey = null,
  adminUser = null,
  metadata = undefined,
}) {
  const numericDelta = Number(delta);
  if (!Number.isInteger(numericDelta) || numericDelta === 0) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      "Credit adjustment must be a non-zero whole number."
    );
  }

  if (idempotencyKey) {
    const existingTx = await CreditTransaction.findOne({ idempotencyKey });
    if (existingTx) {
      const currentUser = await User.findById(userId).select("credits");
      return {
        duplicate: true,
        transaction: existingTx,
        balance: currentUser?.credits ?? existingTx.balanceAfter,
      };
    }
  }

  const filter =
    numericDelta < 0
      ? { _id: userId, credits: { $gte: Math.abs(numericDelta) } }
      : { _id: userId };

  const updatedUser = await User.findOneAndUpdate(
    filter,
    { $inc: { credits: numericDelta } },
    { new: true }
  ).select("_id credits");

  if (!updatedUser) {
    const exists = await User.exists({ _id: userId });
    if (!exists) {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, "User not found.");
    }
    throw new AppError(
      400,
      ERROR_CODES.INSUFFICIENT_CREDITS,
      "You do not have enough credits for this action."
    );
  }

  const balanceAfter = updatedUser.credits;
  const balanceBefore = balanceAfter - numericDelta;

  try {
    const tx = await CreditTransaction.create({
      user: userId,
      type,
      amount: numericDelta,
      balanceBefore,
      balanceAfter,
      referenceId,
      subscription: subscriptionId,
      payment: paymentId,
      description: String(description || type).slice(0, 280),
      idempotencyKey: idempotencyKey || undefined,
      adminUser: adminUser || null,
      metadata,
    });

    return {
      duplicate: false,
      transaction: tx,
      balance: balanceAfter,
    };
  } catch (err) {
    // Roll back balance delta if idempotencyKey raced against a concurrent request
    await User.updateOne(
      { _id: userId },
      { $inc: { credits: -numericDelta } }
    ).catch(() => {});

    if (err?.code === 11000 && idempotencyKey) {
      const existingTx = await CreditTransaction.findOne({ idempotencyKey });
      const currentUser = await User.findById(userId).select("credits");
      return {
        duplicate: true,
        transaction: existingTx,
        balance: currentUser?.credits ?? existingTx?.balanceAfter ?? 0,
      };
    }

    throw err;
  }
}

export async function recordRegistrationCreditReward(user, now = new Date()) {
  if (!user?._id) return null;
  const anchorDay = now.getUTCDate();
  const nextFreeCreditAt = addCalendarMonthWithAnchor(now, anchorDay);

  await User.updateOne(
    { _id: user._id, nextFreeCreditAt: null },
    {
      $set: {
        plan: "free",
        freeCycleAnchorDay: anchorDay,
        nextFreeCreditAt,
      },
    }
  );

  const txKey = `reg_reward:${user._id}`;
  const existing = await CreditTransaction.findOne({ idempotencyKey: txKey });
  if (existing) return existing;

  const initialCredits = Number(user.credits || FREE_MONTHLY_CREDITS);
  try {
    return await CreditTransaction.create({
      user: user._id,
      type: "registration_reward",
      amount: initialCredits,
      balanceBefore: 0,
      balanceAfter: initialCredits,
      referenceId: String(user._id),
      description: `Welcome registration allocation (${initialCredits} free credits)`,
      idempotencyKey: txKey,
    });
  } catch (err) {
    if (err?.code === 11000) {
      return CreditTransaction.findOne({ idempotencyKey: txKey });
    }
    throw err;
  }
}

/**
 * Resets a user's credit balance cleanly for a new monthly billing/anniversary cycle
 * without rolling over unused credits from the previous expired cycle.
 */
export async function resetMonthlyCreditsForCycle({
  userId,
  targetCredits,
  allocationType,
  referenceId = null,
  description,
  expireDescription = "Unused monthly credits expired at cycle end",
  expireKey,
  grantKey,
  subscriptionId = null,
  paymentId = null,
  setUserFields = {},
}) {
  const safeTarget = Math.max(0, Number(targetCredits) || 0);

  if (grantKey) {
    const existingGrant = await CreditTransaction.findOne({ idempotencyKey: grantKey });
    if (existingGrant) {
      if (Object.keys(setUserFields).length > 0) {
        await User.updateOne({ _id: userId }, { $set: setUserFields });
      }
      const currentUser = await User.findById(userId).select("credits");
      return {
        duplicate: true,
        balance: currentUser?.credits ?? existingGrant.balanceAfter,
      };
    }
  }

  const prevUser = await User.findOneAndUpdate(
    { _id: userId },
    { $set: { credits: safeTarget, ...setUserFields } },
    { new: false }
  ).select("_id credits");

  if (!prevUser) {
    throw new AppError(404, ERROR_CODES.NOT_FOUND, "User not found.");
  }

  const previousBalance = Math.max(0, Number(prevUser.credits || 0));

  if (previousBalance > 0) {
    try {
      await CreditTransaction.create({
        user: userId,
        type: "monthly_credit_expiry",
        amount: -previousBalance,
        balanceBefore: previousBalance,
        balanceAfter: 0,
        referenceId,
        subscription: subscriptionId,
        payment: paymentId,
        description: String(expireDescription).slice(0, 280),
        idempotencyKey: expireKey || undefined,
      });
    } catch (err) {
      if (err?.code !== 11000) throw err;
    }
  }

  try {
    await CreditTransaction.create({
      user: userId,
      type: allocationType,
      amount: safeTarget,
      balanceBefore: 0,
      balanceAfter: safeTarget,
      referenceId,
      subscription: subscriptionId,
      payment: paymentId,
      description: String(description || allocationType).slice(0, 280),
      idempotencyKey: grantKey || undefined,
    });
  } catch (err) {
    if (err?.code !== 11000) throw err;
  }

  return {
    duplicate: false,
    expiredCredits: previousBalance,
    balance: safeTarget,
  };
}

/**
 * Evaluates and reconciles monthly expiring free credits without paid cron jobs.
 * Monthly credits expire at the end of each cycle (no rollover) and reset cleanly
 * to the Free plan's monthly allowance on the next cycle.
 */
export async function reconcileFreeMonthlyCredits(userId, now = new Date()) {
  const user = await User.findById(userId).select(
    "_id credits plan entitlementPeriodStart entitlementPeriodEnd freeCycleAnchorDay nextFreeCreditAt createdAt isEmailVerified accountStatus"
  );
  if (!user || user.isEmailVerified !== true || user.accountStatus === "suspended") {
    return user;
  }

  // If paid plan entitlement expired cleanly, downgrade effective plan to free and reset cycle credits
  if (
    user.plan !== "free" &&
    user.entitlementPeriodEnd &&
    new Date(user.entitlementPeriodEnd) <= now
  ) {
    const activePaidSub = await Subscription.exists({
      user: user._id,
      status: { $in: ["active", "scheduled_cancellation", "renewal_pending"] },
      currentPeriodEnd: { $gt: now },
    });

    if (!activePaidSub) {
      const anchor =
        user.freeCycleAnchorDay ||
        new Date(user.createdAt || now).getUTCDate();
      const nextDue = addCalendarMonthWithAnchor(now, anchor);
      const endTag = new Date(user.entitlementPeriodEnd).toISOString().slice(0, 10);

      const resetRes = await resetMonthlyCreditsForCycle({
        userId: user._id,
        targetCredits: FREE_MONTHLY_CREDITS,
        allocationType: "monthly_free_allocation",
        referenceId: `free_downgrade:${user._id}:${endTag}`,
        description: `Monthly Free Plan reset (${now.toISOString().slice(0, 7)})`,
        expireDescription: `Unused paid-cycle credits expired (${endTag})`,
        expireKey: `free_downgrade_expire:${user._id}:${endTag}`,
        grantKey: `free_downgrade:${user._id}:${endTag}`,
        setUserFields: {
          plan: "free",
          freeCycleAnchorDay: anchor,
          nextFreeCreditAt: nextDue,
        },
      });

      user.plan = "free";
      user.freeCycleAnchorDay = anchor;
      user.nextFreeCreditAt = nextDue;
      user.credits = resetRes.balance;
      return user;
    }
  }

  if (user.plan !== "free") {
    return user;
  }

  // Lazy migration for pre-subscription users: initialize cycle without duplicating registration bonus
  if (!user.nextFreeCreditAt) {
    const createdAnchor = new Date(user.createdAt || now).getUTCDate();
    const anchorDay = user.freeCycleAnchorDay || createdAnchor;
    const nextDue = addCalendarMonthWithAnchor(now, anchorDay);
    await User.updateOne(
      { _id: user._id, nextFreeCreditAt: null },
      {
        $set: {
          freeCycleAnchorDay: anchorDay,
          nextFreeCreditAt: nextDue,
        },
      }
    );
    user.freeCycleAnchorDay = anchorDay;
    user.nextFreeCreditAt = nextDue;
    return user;
  }

  // Do not grant free monthly credits during any paid entitlement overlap
  if (
    user.entitlementPeriodEnd &&
    new Date(user.entitlementPeriodEnd) > now
  ) {
    return user;
  }

  const anchorDay =
    user.freeCycleAnchorDay || new Date(user.createdAt || now).getUTCDate();
  const dueDate = new Date(user.nextFreeCreditAt);

  if (dueDate <= now) {
    let latestDue = dueDate;
    let nextFutureDue = addCalendarMonthWithAnchor(dueDate, anchorDay);
    let guard = 0;

    while (nextFutureDue <= now && guard < MAX_CATCHUP_CYCLES) {
      latestDue = nextFutureDue;
      nextFutureDue = addCalendarMonthWithAnchor(nextFutureDue, anchorDay);
      guard += 1;
    }

    const cycleDateTag = latestDue.toISOString().slice(0, 10);
    const cycleMonthTag = latestDue.toISOString().slice(0, 7);
    const cycleKey = `free_cycle:${user._id}:${cycleDateTag}`;
    const expireKey = `free_expire:${user._id}:${cycleDateTag}`;

    // Ensure no paid entitlement overlapped the active cycle boundary
    const overlappingPaid = await Subscription.exists({
      user: user._id,
      isDemo: { $ne: true },
      currentPeriodStart: { $lte: latestDue },
      currentPeriodEnd: { $gt: latestDue },
    });

    if (overlappingPaid) {
      await User.updateOne(
        { _id: user._id, plan: "free", nextFreeCreditAt: dueDate },
        { $set: { nextFreeCreditAt: nextFutureDue } }
      );
      user.nextFreeCreditAt = nextFutureDue;
      return user;
    }

    const existingCycle = await CreditTransaction.findOne({ idempotencyKey: cycleKey });
    if (existingCycle) {
      await User.updateOne(
        { _id: user._id, plan: "free", nextFreeCreditAt: dueDate },
        { $set: { nextFreeCreditAt: nextFutureDue } }
      );
      user.nextFreeCreditAt = nextFutureDue;
      return user;
    }

    // Optimistically advance cycle and reset monthly balance atomically (no rollover across expired months)
    const locked = await User.findOneAndUpdate(
      {
        _id: user._id,
        plan: "free",
        nextFreeCreditAt: dueDate,
      },
      {
        $set: {
          nextFreeCreditAt: nextFutureDue,
          credits: FREE_MONTHLY_CREDITS,
        },
      },
      { new: false }
    );

    if (locked) {
      const previousCredits = Math.max(0, Number(locked.credits || 0));
      if (previousCredits > 0) {
        try {
          await CreditTransaction.create({
            user: user._id,
            type: "monthly_credit_expiry",
            amount: -previousCredits,
            balanceBefore: previousCredits,
            balanceAfter: 0,
            referenceId: cycleKey,
            description: `Unused monthly credits expired at cycle end (${cycleMonthTag})`,
            idempotencyKey: expireKey,
          });
        } catch (err) {
          if (err?.code !== 11000) throw err;
        }
      }

      try {
        await CreditTransaction.create({
          user: user._id,
          type: "monthly_free_allocation",
          amount: FREE_MONTHLY_CREDITS,
          balanceBefore: 0,
          balanceAfter: FREE_MONTHLY_CREDITS,
          referenceId: cycleKey,
          description: `Monthly Free Plan allocation (${cycleMonthTag})`,
          idempotencyKey: cycleKey,
        });
      } catch (err) {
        if (err?.code !== 11000) throw err;
      }

      user.credits = FREE_MONTHLY_CREDITS;
      user.nextFreeCreditAt = nextFutureDue;
    }
  }

  return user;
}

export async function getUserCreditSummary(userId, limit = 50) {
  const [totals, transactions] = await Promise.all([
    CreditTransaction.aggregate([
      { $match: { user: userId } },
      {
        $group: {
          _id: null,
          totalReceived: {
            $sum: { $cond: [{ $gt: ["$amount", 0] }, "$amount", 0] },
          },
          totalConsumed: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $lt: ["$amount", 0] },
                    { $ne: ["$type", "monthly_credit_expiry"] },
                  ],
                },
                { $abs: "$amount" },
                0,
              ],
            },
          },
        },
      },
    ]),
    CreditTransaction.find({ user: userId })
      .sort({ createdAt: -1 })
      .limit(limit),
  ]);

  return {
    totalReceived: totals[0]?.totalReceived || 0,
    totalConsumed: totals[0]?.totalConsumed || 0,
    transactions,
  };
}
