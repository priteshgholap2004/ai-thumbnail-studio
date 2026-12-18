import AdminAuditLog from "../models/AdminAuditLog.model.js";
import { redactValue } from "./redact.js";

export async function writeAdminAuditLog({
  actor = null,
  actorEmail = "",
  source = "web",
  action,
  targetType = "user",
  targetId = "",
  reason,
  details = undefined,
}) {
  try {
    return await AdminAuditLog.create({
      actor,
      actorEmail: String(actorEmail || "").slice(0, 160),
      source,
      action: String(action || "unknown").slice(0, 80),
      targetType,
      targetId: String(targetId || "").slice(0, 120),
      reason: String(reason || "Administrative action").trim().slice(0, 300),
      details: details !== undefined ? redactValue(details) : undefined,
    });
  } catch (err) {
    console.warn("[ADMIN_AUDIT_LOG_ERROR]", err?.message || err);
    return null;
  }
}
