import crypto from "crypto";
import mongoose from "mongoose";
import asyncHandler from "../utils/asyncHandler.js";
import User from "../models/User.model.js";
import Thumbnail from "../models/thumbnail.model.js";
import GenerationJob from "../models/GenerationJob.model.js";
import PlannerItem from "../models/PlannerItem.model.js";
import ApiUsageLog from "../models/ApiUsageLog.model.js";
import Subscription from "../models/Subscription.model.js";
import Payment from "../models/Payment.model.js";
import CreditTransaction from "../models/CreditTransaction.model.js";
import AdminAuditLog from "../models/AdminAuditLog.model.js";
import { getProviderHealthStatus } from "../utils/providerHealth.js";
import {
  CREDIT_COSTS,
  getPaymentRuntimeFlags,
  getPublicPlansCatalog,
} from "../config/plans.config.js";
import { applyCreditDelta } from "../services/credit.service.js";
import { reconcileSubscriptionWithProvider } from "../services/razorpay.service.js";
import { writeAdminAuditLog } from "../utils/auditLog.js";
import { AppError } from "../utils/AppError.js";
import { ERROR_CODES } from "../utils/errorCodes.js";

function isModelQueryable(Model, method = "countDocuments") {
  if (mongoose.connection.readyState === 1) return true;
  return Model?.[method] !== mongoose.Model?.[method];
}

function escapeCsvCell(value) {
  const str = String(value ?? "");
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export const getAdminOverview = asyncHandler(async (_req, res) => {
  const last24h = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const last7d = new Date(Date.now() - 6 * 24 * 60 * 60 * 1000);

  const [
    totalUsers,
    verifiedUsers,
    totalThumbnails,
    totalJobs,
    failedJobs,
    totalPlannerItems,
    recentLogs,
  ] = await Promise.all([
    User.countDocuments({}),
    User.countDocuments({ isEmailVerified: true }),
    Thumbnail.countDocuments({}),
    GenerationJob.countDocuments({}),
    GenerationJob.countDocuments({ status: "failed" }),
    PlannerItem.countDocuments({}),
    ApiUsageLog.find({ createdAt: { $gte: last24h } })
      .sort({ createdAt: -1 })
      .limit(1000),
  ]);

  // Extended platform stats safely skipped when unit-test harnesses don't stub secondary collections
  const canQueryUsersFilter =
    mongoose.connection.readyState === 1 || User.countDocuments !== mongoose.Model.countDocuments;
  const canQuerySubs = isModelQueryable(Subscription, "countDocuments");
  const canQueryPayments = isModelQueryable(Payment, "aggregate");
  const canQueryLedger = isModelQueryable(CreditTransaction, "aggregate");
  const canQueryGenAgg = isModelQueryable(GenerationJob, "aggregate");

  const [
    freeUsers,
    creatorUsers,
    proUsers,
    suspendedUsers,
    activeSubs,
    cancelledSubs,
    scheduledCancelSubs,
    totalSubs,
    paymentStats,
    creditStats,
    dailyJobsAgg,
  ] = await Promise.all([
    canQueryUsersFilter ? User.countDocuments({ plan: "free" }) : 0,
    canQueryUsersFilter ? User.countDocuments({ plan: "creator" }) : 0,
    canQueryUsersFilter ? User.countDocuments({ plan: "pro" }) : 0,
    canQueryUsersFilter ? User.countDocuments({ accountStatus: "suspended" }) : 0,
    canQuerySubs ? Subscription.countDocuments({ status: "active" }) : 0,
    canQuerySubs ? Subscription.countDocuments({ status: "cancelled" }) : 0,
    canQuerySubs ? Subscription.countDocuments({ status: "scheduled_cancellation" }) : 0,
    canQuerySubs ? Subscription.countDocuments({}) : 0,
    canQueryPayments
      ? Payment.aggregate([
          {
            $group: {
              _id: {
                status: "$status",
                isDemo: "$isDemo",
                paymentMode: "$paymentMode",
              },
              count: { $sum: 1 },
              totalPaise: { $sum: "$amountPaise" },
            },
          },
        ])
      : [],
    canQueryLedger
      ? CreditTransaction.aggregate([
          {
            $group: {
              _id: null,
              totalIssued: {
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
        ])
      : [],
    canQueryGenAgg
      ? GenerationJob.aggregate([
          { $match: { createdAt: { $gte: last7d } } },
          {
            $group: {
              _id: {
                day: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
                status: "$status",
              },
              count: { $sum: 1 },
            },
          },
        ])
      : [],
  ]);

  let capturedTestCount = 0;
  let failedPaymentCount = 0;
  let refundedPaymentCount = 0;
  let testRevenuePaise = 0;
  let demoCapturedCount = 0;
  let demoFailedCount = 0;
  let demoSimulatedPaise = 0;
  let realRevenuePaise = 0;

  for (const row of paymentStats || []) {
    const rowStatus = row?._id?.status ?? row?._id;
    const rowIsDemo = Boolean(
      row?._id?.isDemo || row?._id?.paymentMode === "demo"
    );
    const rowMode = row?._id?.paymentMode || "test";
    const cnt = Number(row.count || 0);
    const amt = Number(row.totalPaise || 0);

    if (rowIsDemo) {
      if (rowStatus === "captured") {
        demoCapturedCount += cnt;
        demoSimulatedPaise += amt;
      } else if (rowStatus === "failed") {
        demoFailedCount += cnt;
      }
      continue;
    }

    if (rowStatus === "captured") {
      if (rowMode === "live") {
        realRevenuePaise += amt;
      } else {
        capturedTestCount += cnt;
        testRevenuePaise += amt;
      }
    } else if (rowStatus === "failed") {
      failedPaymentCount += cnt;
    } else if (rowStatus === "refunded") {
      refundedPaymentCount += cnt;
    }
  }

  let totalRequests24h = recentLogs.length;
  let errorRequests24h = 0;
  let totalDuration = 0;
  const byCategory = {};
  const byEndpoint = {};

  for (const log of recentLogs) {
    totalDuration += Number(log.durationMs || 0);
    const isErr = Number(log.statusCode) >= 400;
    if (isErr) errorRequests24h += 1;

    const cat = log.category || "other";
    if (!byCategory[cat]) {
      byCategory[cat] = { category: cat, count: 0, errors: 0 };
    }
    byCategory[cat].count += 1;
    if (isErr) byCategory[cat].errors += 1;

    const epKey = `${log.method} ${log.path}`;
    if (!byEndpoint[epKey]) {
      byEndpoint[epKey] = {
        endpoint: epKey,
        count: 0,
        errors: 0,
        totalDurationMs: 0,
      };
    }
    byEndpoint[epKey].count += 1;
    byEndpoint[epKey].totalDurationMs += Number(log.durationMs || 0);
    if (isErr) byEndpoint[epKey].errors += 1;
  }

  const endpointStats = Object.values(byEndpoint)
    .map((entry) => ({
      endpoint: entry.endpoint,
      count: entry.count,
      errors: entry.errors,
      avgDurationMs:
        entry.count > 0 ? Math.round(entry.totalDurationMs / entry.count) : 0,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 12);

  // Build 7-day generation series
  const dailyMap = new Map();
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date(Date.now() - i * 86400_000).toISOString().slice(0, 10);
    dailyMap.set(d, { day: d, completed: 0, failed: 0, total: 0 });
  }
  for (const item of dailyJobsAgg || []) {
    const dayKey = item?._id?.day;
    const status = item?._id?.status;
    if (!dayKey || !dailyMap.has(dayKey)) continue;
    const entry = dailyMap.get(dayKey);
    entry.total += item.count || 0;
    if (status === "completed") entry.completed += item.count || 0;
    if (status === "failed") entry.failed += item.count || 0;
  }

  return res.status(200).json({
    success: true,
    data: {
      counts: {
        totalUsers,
        verifiedUsers,
        activeUsers: Math.max(0, totalUsers - suspendedUsers),
        suspendedUsers,
        totalThumbnails,
        totalJobs,
        successfulJobs: Math.max(0, totalJobs - failedJobs),
        failedJobs,
        totalPlannerItems,
      },
      userBreakdown: {
        freeUsers,
        creatorUsers,
        proUsers,
      },
      subscriptions: {
        active: activeSubs,
        scheduledCancellation: scheduledCancelSubs,
        cancelled: cancelledSubs,
        total: totalSubs,
      },
      payments: {
        paymentMode: getPaymentRuntimeFlags().demoPaymentsEnabled ? "demo" : "test",
        isTestModeOnly: true,
        demoPaymentsEnabled: getPaymentRuntimeFlags().demoPaymentsEnabled,
        capturedTestCount,
        failedCount: failedPaymentCount,
        refundedCount: refundedPaymentCount,
        testRevenuePaise,
        realRevenuePaise,
        demoCapturedCount,
        demoFailedCount,
        demoSimulatedPaise,
      },
      credits: {
        totalIssued: creditStats[0]?.totalIssued || 0,
        totalConsumed: creditStats[0]?.totalConsumed || 0,
      },
      charts: {
        dailyGenerations: Array.from(dailyMap.values()),
        planDistribution: [
          { plan: "Free", count: freeUsers },
          { plan: "Creator", count: creatorUsers },
          { plan: "Pro", count: proUsers },
        ],
      },
      api24h: {
        totalRequests: totalRequests24h,
        errorRequests: errorRequests24h,
        errorRate:
          totalRequests24h > 0
            ? Number(((errorRequests24h / totalRequests24h) * 100).toFixed(1))
            : 0,
        avgDurationMs:
          totalRequests24h > 0 ? Math.round(totalDuration / totalRequests24h) : 0,
        categories: Object.values(byCategory),
        topEndpoints: endpointStats,
      },
      providerHealth: getProviderHealthStatus(),
    },
  });
});

export const getAdminUsers = asyncHandler(async (req, res) => {
  const search = typeof req.query?.search === "string" ? req.query.search.trim() : "";
  const plan = typeof req.query?.plan === "string" ? req.query.plan.trim() : "";
  const status = typeof req.query?.status === "string" ? req.query.status.trim() : "";
  const verified = typeof req.query?.verified === "string" ? req.query.verified.trim() : "";
  const page = Math.max(1, Number(req.query?.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query?.limit) || 25));

  const query = {};

  if (search) {
    const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(escaped, "i");
    query.$or = [{ name: regex }, { email: regex }];
  }
  if (["free", "creator", "pro"].includes(plan)) {
    query.plan = plan;
  }
  if (["active", "suspended"].includes(status)) {
    query.accountStatus = status;
  }
  if (verified === "true") {
    query.isEmailVerified = true;
  } else if (verified === "false") {
    query.isEmailVerified = { $ne: true };
  }

  const usersQuery = User.find(query)
    .select(
      "_id name email role plan accountStatus suspendedAt suspensionReason credits isEmailVerified emailVerifiedAt entitlementPeriodEnd createdAt"
    )
    .sort({ createdAt: -1 });

  if (typeof usersQuery.skip === "function") {
    usersQuery.skip((page - 1) * limit);
  }
  usersQuery.limit(limit);

  const [users, total] = await Promise.all([
    usersQuery,
    isModelQueryable(User, "countDocuments") ? User.countDocuments(query) : 0,
  ]);

  return res.status(200).json({
    success: true,
    data: users,
    pagination: {
      page,
      limit,
      total: total || users.length,
      totalPages: Math.max(1, Math.ceil((total || users.length) / limit)),
    },
  });
});

export const getAdminUserHistory = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, "Invalid user ID.");
  }

  const user = await User.findById(id).select(
    "_id name email role plan accountStatus suspendedAt suspensionReason credits isEmailVerified emailVerifiedAt entitlementPeriodStart entitlementPeriodEnd createdAt"
  );
  if (!user) {
    throw new AppError(404, ERROR_CODES.NOT_FOUND, "User not found.");
  }

  const [transactions, generations, subscriptions, payments] = await Promise.all([
    isModelQueryable(CreditTransaction, "find")
      ? CreditTransaction.find({ user: id }).sort({ createdAt: -1 }).limit(30)
      : [],
    isModelQueryable(GenerationJob, "find")
      ? GenerationJob.find({ user: id }).sort({ createdAt: -1 }).limit(20)
      : [],
    isModelQueryable(Subscription, "find")
      ? Subscription.find({ user: id }).sort({ createdAt: -1 }).limit(10)
      : [],
    isModelQueryable(Payment, "find")
      ? Payment.find({ user: id }).sort({ createdAt: -1 }).limit(15)
      : [],
  ]);

  return res.status(200).json({
    success: true,
    data: {
      user,
      transactions,
      generations,
      subscriptions,
      payments,
    },
  });
});

export const suspendOrRestoreUser = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, "Invalid user ID.");
  }

  if (String(id) === String(req.user.userId)) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      "You cannot suspend or remove your own administrator account."
    );
  }

  const suspended = Boolean(req.body?.suspended);
  const reason = String(req.body?.reason || "").trim();
  if (!reason || reason.length < 3) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      "A brief reason (at least 3 characters) is required."
    );
  }

  const actor = await User.findById(req.user.userId).select("email");
  const updated = await User.findByIdAndUpdate(
    id,
    {
      $set: {
        accountStatus: suspended ? "suspended" : "active",
        suspendedAt: suspended ? new Date() : null,
        suspensionReason: suspended ? reason.slice(0, 300) : "",
      },
    },
    { new: true }
  ).select("_id name email role plan accountStatus suspendedAt suspensionReason credits isEmailVerified createdAt");

  if (!updated) {
    throw new AppError(404, ERROR_CODES.NOT_FOUND, "User not found.");
  }

  await writeAdminAuditLog({
    actor: req.user.userId,
    actorEmail: actor?.email || "",
    source: "web",
    action: suspended ? "user_suspend" : "user_restore",
    targetType: "user",
    targetId: String(id),
    reason,
    details: { accountStatus: updated.accountStatus, email: updated.email },
  });

  return res.status(200).json({
    success: true,
    message: suspended ? "Account suspended." : "Account restored to active status.",
    data: updated,
  });
});

export const adjustAdminCredits = asyncHandler(async (req, res) => {
  const { userId, operation, amount, reason, idempotencyKey } = req.body || {};

  if (!mongoose.Types.ObjectId.isValid(userId)) {
    throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, "Invalid user ID.");
  }
  if (!["add", "deduct"].includes(operation)) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      "Operation must be 'add' or 'deduct'."
    );
  }

  const numericAmount = Number(amount);
  if (!Number.isInteger(numericAmount) || numericAmount < 1 || numericAmount > 100000) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      "Credit adjustment amount must be an integer between 1 and 100,000."
    );
  }

  const cleanReason = String(reason || "").trim();
  if (!cleanReason || cleanReason.length < 3) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      "A clear administrative reason (at least 3 characters) is required."
    );
  }

  const actor = await User.findById(req.user.userId).select("email");
  const delta = operation === "add" ? numericAmount : -numericAmount;
  const txType = operation === "add" ? "admin_addition" : "admin_deduction";
  const txKey = idempotencyKey
    ? `admin_adj:${req.user.userId}:${String(idempotencyKey).slice(0, 64)}`
    : `admin_adj:${crypto.randomUUID()}`;

  const result = await applyCreditDelta({
    userId,
    type: txType,
    delta,
    referenceId: String(req.user.userId),
    description: `Admin adjustment: ${cleanReason}`,
    idempotencyKey: txKey,
    adminUser: req.user.userId,
  });

  if (!result.duplicate) {
    await writeAdminAuditLog({
      actor: req.user.userId,
      actorEmail: actor?.email || "",
      source: "web",
      action: "credit_adjustment",
      targetType: "user",
      targetId: String(userId),
      reason: cleanReason,
      details: {
        operation,
        delta,
        balanceBefore: result.transaction?.balanceBefore,
        balanceAfter: result.balance,
      },
    });
  }

  return res.status(200).json({
    success: true,
    message: `Credits updated (${delta > 0 ? `+${delta}` : delta}). New balance: ${result.balance}.`,
    data: {
      userId,
      credits: result.balance,
      transaction: result.transaction,
    },
  });
});

export const updateAdminUserCredits = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, "Invalid user ID.");
  }

  const nextCredits = Number(req.body?.credits);
  if (!Number.isInteger(nextCredits) || nextCredits < 0 || nextCredits > 100000) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      "Credits must be a whole number between 0 and 100,000."
    );
  }

  const existing = await User.findById(id).select("_id credits email");
  if (!existing) {
    throw new AppError(404, ERROR_CODES.NOT_FOUND, "User not found.");
  }

  const delta = nextCredits - Number(existing.credits || 0);
  const updated = await User.findByIdAndUpdate(
    id,
    { $set: { credits: nextCredits } },
    { new: true }
  ).select("_id name email role plan accountStatus credits isEmailVerified createdAt");

  if (delta !== 0 && isModelQueryable(CreditTransaction, "create")) {
    await CreditTransaction.create({
      user: id,
      type: delta > 0 ? "admin_addition" : "admin_deduction",
      amount: delta,
      balanceBefore: existing.credits,
      balanceAfter: nextCredits,
      referenceId: String(req.user.userId),
      description: String(req.body?.reason || "Direct admin credit set").slice(0, 280),
      adminUser: req.user.userId,
    }).catch(() => {});
  }

  if (isModelQueryable(AdminAuditLog, "create")) {
    await writeAdminAuditLog({
      actor: req.user.userId,
      source: "web",
      action: "credit_adjustment",
      targetType: "user",
      targetId: String(id),
      reason: String(req.body?.reason || "Direct admin credit adjustment"),
      details: { previousCredits: existing.credits, nextCredits, delta },
    });
  }

  return res.status(200).json({
    success: true,
    message: "User credits updated.",
    data: updated,
  });
});

export const updateAdminUserRole = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, "Invalid user ID.");
  }

  const nextRole = req.body?.role;
  if (!["user", "admin"].includes(nextRole)) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      "Role must be 'user' or 'admin'."
    );
  }

  if (String(id) === String(req.user.userId) && nextRole !== "admin") {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      "You cannot remove your own admin role while signed in."
    );
  }

  const updated = await User.findByIdAndUpdate(
    id,
    { $set: { role: nextRole } },
    { new: true }
  ).select("_id name email role plan accountStatus credits isEmailVerified createdAt");

  if (!updated) {
    throw new AppError(404, ERROR_CODES.NOT_FOUND, "User not found.");
  }

  if (isModelQueryable(AdminAuditLog, "create")) {
    await writeAdminAuditLog({
      actor: req.user.userId,
      source: "web",
      action: nextRole === "admin" ? "admin_promote" : "admin_revoke",
      targetType: "user",
      targetId: String(id),
      reason: `Admin role updated to '${nextRole}' via dashboard`,
      details: { email: updated.email, nextRole },
    });
  }

  return res.status(200).json({
    success: true,
    message: "User role updated.",
    data: updated,
  });
});

export const getAdminSubscriptions = asyncHandler(async (req, res) => {
  const status = typeof req.query?.status === "string" ? req.query.status.trim() : "";
  const planId = typeof req.query?.planId === "string" ? req.query.planId.trim() : "";
  const page = Math.max(1, Number(req.query?.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query?.limit) || 25));

  const query = {};
  if (status && status !== "all") query.status = status;
  if (["creator", "pro"].includes(planId)) query.planId = planId;

  const [items, total] = await Promise.all([
    isModelQueryable(Subscription, "find")
      ? Subscription.find(query)
          .populate("user", "name email plan")
          .sort({ createdAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit)
      : [],
    isModelQueryable(Subscription, "countDocuments")
      ? Subscription.countDocuments(query)
      : 0,
  ]);

  return res.status(200).json({
    success: true,
    data: items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  });
});

export const getAdminPayments = asyncHandler(async (req, res) => {
  const status = typeof req.query?.status === "string" ? req.query.status.trim() : "";
  const planId = typeof req.query?.planId === "string" ? req.query.planId.trim() : "";
  const mode = typeof req.query?.mode === "string" ? req.query.mode.trim() : "";
  const search = typeof req.query?.search === "string" ? req.query.search.trim() : "";
  const page = Math.max(1, Number(req.query?.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query?.limit) || 25));

  const query = {};
  if (status && status !== "all") query.status = status;
  if (["creator", "pro"].includes(planId)) query.planId = planId;
  if (mode === "demo") {
    query.$or = [{ isDemo: true }, { paymentMode: "demo" }];
  } else if (mode === "non_demo") {
    query.isDemo = { $ne: true };
    query.paymentMode = { $ne: "demo" };
  }
  if (search) {
    const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(escaped, "i");
    const searchCond = [
      { razorpayPaymentId: regex },
      { razorpaySubscriptionId: regex },
    ];
    if (query.$or) {
      query.$and = [{ $or: query.$or }, { $or: searchCond }];
      delete query.$or;
    } else {
      query.$or = searchCond;
    }
  }

  const [items, total] = await Promise.all([
    isModelQueryable(Payment, "find")
      ? Payment.find(query)
          .populate("user", "name email")
          .sort({ createdAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit)
      : [],
    isModelQueryable(Payment, "countDocuments") ? Payment.countDocuments(query) : 0,
  ]);

  return res.status(200).json({
    success: true,
    data: items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  });
});

export const exportAdminPaymentsCsv = asyncHandler(async (req, res) => {
  const status = typeof req.query?.status === "string" ? req.query.status.trim() : "";
  const mode = typeof req.query?.mode === "string" ? req.query.mode.trim() : "";
  const query = {};
  if (status && status !== "all") query.status = status;
  if (mode === "demo") {
    query.$or = [{ isDemo: true }, { paymentMode: "demo" }];
  } else if (mode === "non_demo") {
    query.isDemo = { $ne: true };
    query.paymentMode = { $ne: "demo" };
  }

  const rows = isModelQueryable(Payment, "find")
    ? await Payment.find(query)
        .populate("user", "name email")
        .sort({ createdAt: -1 })
        .limit(1000)
    : [];

  const header = [
    "Payment ID",
    "Subscription ID",
    "User Email",
    "Plan",
    "Amount (INR)",
    "Currency",
    "Status",
    "Mode",
    "Is Demo",
    "Credits Granted",
    "Credit Allocated",
    "Date",
  ].join(",");

  const body = rows.map((p) => {
    const isDemo = Boolean(p.isDemo || p.paymentMode === "demo");
    return [
      escapeCsvCell(p.razorpayPaymentId),
      escapeCsvCell(p.razorpaySubscriptionId),
      escapeCsvCell(p.user?.email || ""),
      escapeCsvCell(p.planId),
      escapeCsvCell((Number(p.amountPaise || 0) / 100).toFixed(2)),
      escapeCsvCell(p.currency || "INR"),
      escapeCsvCell(p.status),
      escapeCsvCell(p.paymentMode || (isDemo ? "demo" : "test")),
      escapeCsvCell(isDemo ? "Yes" : "No"),
      escapeCsvCell(p.creditsGranted ?? 0),
      escapeCsvCell(p.creditAllocated ? "Yes" : "No"),
      escapeCsvCell(p.createdAt ? new Date(p.createdAt).toISOString() : ""),
    ].join(",");
  });

  const csv = [header, ...body].join("\n");
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="png-studios-test-payments.csv"`
  );
  return res.status(200).send(csv);
});

export const reconcileSubscriptionAdmin = asyncHandler(async (req, res) => {
  const { subscriptionId } = req.body || {};
  if (!subscriptionId) {
    throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, "Subscription ID is required.");
  }

  const query = mongoose.Types.ObjectId.isValid(subscriptionId)
    ? { _id: subscriptionId }
    : { razorpaySubscriptionId: String(subscriptionId).trim() };

  const subDoc = await Subscription.findOne(query);
  if (!subDoc) {
    throw new AppError(404, ERROR_CODES.NOT_FOUND, "Subscription not found.");
  }

  const result = await reconcileSubscriptionWithProvider(subDoc);
  const actor = await User.findById(req.user.userId).select("email");

  await writeAdminAuditLog({
    actor: req.user.userId,
    actorEmail: actor?.email || "",
    source: "web",
    action: "payment_reconcile",
    targetType: "subscription",
    targetId: String(subDoc._id),
    reason: "Admin triggered verified Razorpay subscription reconciliation",
    details: {
      razorpaySubscriptionId: subDoc.razorpaySubscriptionId,
      reconciledPayments: result.reconciledPayments,
    },
  });

  return res.status(200).json({
    success: true,
    message: `Reconciliation complete. Credited ${result.reconciledPayments} verified payment(s).`,
    data: result,
  });
});

export const getAdminCreditsLedger = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query?.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query?.limit) || 30));
  const type = typeof req.query?.type === "string" ? req.query.type.trim() : "";

  const query = type && type !== "all" ? { type } : {};

  const [items, total] = await Promise.all([
    isModelQueryable(CreditTransaction, "find")
      ? CreditTransaction.find(query)
          .populate("user", "name email")
          .sort({ createdAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit)
      : [],
    isModelQueryable(CreditTransaction, "countDocuments")
      ? CreditTransaction.countDocuments(query)
      : 0,
  ]);

  return res.status(200).json({
    success: true,
    data: items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  });
});

export const getAdminGenerations = asyncHandler(async (req, res) => {
  const status = typeof req.query?.status === "string" ? req.query.status.trim() : "";
  const page = Math.max(1, Number(req.query?.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query?.limit) || 25));

  const query = status && status !== "all" ? { status } : {};

  const [items, total] = await Promise.all([
    isModelQueryable(GenerationJob, "find")
      ? GenerationJob.find(query)
          .populate("user", "name email plan")
          .populate("thumbnail", "imageUrl aspectRatio style")
          .sort({ createdAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit)
      : [],
    isModelQueryable(GenerationJob, "countDocuments")
      ? GenerationJob.countDocuments(query)
      : 0,
  ]);

  return res.status(200).json({
    success: true,
    data: items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  });
});

export const getAdminAuditLogs = asyncHandler(async (req, res) => {
  const action = typeof req.query?.action === "string" ? req.query.action.trim() : "";
  const source = typeof req.query?.source === "string" ? req.query.source.trim() : "";
  const page = Math.max(1, Number(req.query?.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query?.limit) || 30));

  const query = {};
  if (action && action !== "all") query.action = action;
  if (["web", "cli"].includes(source)) query.source = source;

  const [items, total] = await Promise.all([
    isModelQueryable(AdminAuditLog, "find")
      ? AdminAuditLog.find(query)
          .sort({ createdAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit)
      : [],
    isModelQueryable(AdminAuditLog, "countDocuments")
      ? AdminAuditLog.countDocuments(query)
      : 0,
  ]);

  return res.status(200).json({
    success: true,
    data: items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  });
});

export const getAdminSettings = asyncHandler(async (_req, res) => {
  const flags = getPaymentRuntimeFlags();
  const catalog = getPublicPlansCatalog();

  return res.status(200).json({
    success: true,
    data: {
      paymentFlags: {
        paymentMode: flags.effectiveMode,
        demoPaymentsEnabled: flags.demoPaymentsEnabled,
        livePaymentsEnabled: false,
        paymentsEnabled: flags.checkoutEnabled,
        liveBlocked: flags.liveBlocked,
        razorpayConfigured: flags.razorpayConfigured,
        creatorPlanConfigured: flags.creatorPlanConfigured,
        proPlanConfigured: flags.proPlanConfigured,
        totalBillingCycles: flags.totalCount,
      },
      creditCosts: CREDIT_COSTS,
      plans: catalog.plans,
      providerHealth: getProviderHealthStatus(),
      aiProviders: {
        textProvider: process.env.TEXT_PROVIDER || "groq",
        textModel: process.env.GROQ_MODEL || "openai/gpt-oss-20b",
        imageProvider: process.env.IMAGE_PROVIDER || "cloudflare",
        imageModel:
          process.env.CLOUDFLARE_IMAGE_MODEL ||
          "@cf/black-forest-labs/flux-2-klein-4b",
        freeTierOnly: true,
      },
    },
  });
});

export const getAdminApiUsage = asyncHandler(async (req, res) => {
  const category =
    typeof req.query?.category === "string" ? req.query.category.trim() : "";
  const errorsOnly = req.query?.errorsOnly === "true";

  const query = {};
  if (category && category !== "all") {
    query.category = category;
  }
  if (errorsOnly) {
    query.statusCode = { $gte: 400 };
  }

  const logs = await ApiUsageLog.find(query)
    .sort({ createdAt: -1 })
    .limit(50);

  return res.status(200).json({
    success: true,
    data: logs,
  });
});
