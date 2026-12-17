import mongoose from "mongoose";
import asyncHandler from "../utils/asyncHandler.js";
import User from "../models/User.model.js";
import Thumbnail from "../models/thumbnail.model.js";
import GenerationJob from "../models/GenerationJob.model.js";
import PlannerItem from "../models/PlannerItem.model.js";
import ApiUsageLog from "../models/ApiUsageLog.model.js";
import { getProviderHealthStatus } from "../utils/providerHealth.js";
import { AppError } from "../utils/AppError.js";
import { ERROR_CODES } from "../utils/errorCodes.js";

export const getAdminOverview = asyncHandler(async (_req, res) => {
  const last24h = new Date(Date.now() - 24 * 60 * 60 * 1000);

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

  return res.status(200).json({
    success: true,
    data: {
      counts: {
        totalUsers,
        verifiedUsers,
        totalThumbnails,
        totalJobs,
        failedJobs,
        totalPlannerItems,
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
  const query = {};

  if (search) {
    const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(escaped, "i");
    query.$or = [{ name: regex }, { email: regex }];
  }

  const users = await User.find(query)
    .select("_id name email role credits isEmailVerified emailVerifiedAt createdAt")
    .sort({ createdAt: -1 })
    .limit(100);

  return res.status(200).json({
    success: true,
    data: users,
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

  const updated = await User.findByIdAndUpdate(
    id,
    { $set: { credits: nextCredits } },
    { new: true }
  ).select("_id name email role credits isEmailVerified createdAt");

  if (!updated) {
    throw new AppError(404, ERROR_CODES.NOT_FOUND, "User not found.");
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
  ).select("_id name email role credits isEmailVerified createdAt");

  if (!updated) {
    throw new AppError(404, ERROR_CODES.NOT_FOUND, "User not found.");
  }

  return res.status(200).json({
    success: true,
    message: "User role updated.",
    data: updated,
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
