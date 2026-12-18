import express from "express";
import authMiddleware from "../middleware/auth.middleware.js";
import adminMiddleware from "../middleware/admin.middleware.js";
import {
  adjustAdminCredits,
  exportAdminPaymentsCsv,
  getAdminApiUsage,
  getAdminAuditLogs,
  getAdminCreditsLedger,
  getAdminGenerations,
  getAdminOverview,
  getAdminPayments,
  getAdminSettings,
  getAdminSubscriptions,
  getAdminUserHistory,
  getAdminUsers,
  reconcileSubscriptionAdmin,
  suspendOrRestoreUser,
  updateAdminUserCredits,
  updateAdminUserRole,
} from "../controllers/admin.controller.js";

const router = express.Router();

router.use(authMiddleware, adminMiddleware);

router.get("/overview", getAdminOverview);
router.get("/users", getAdminUsers);
router.get("/users/:id/history", getAdminUserHistory);
router.patch("/users/:id/suspend", suspendOrRestoreUser);
router.patch("/users/:id/credits", updateAdminUserCredits);
router.patch("/users/:id/role", updateAdminUserRole);
router.post("/credits/adjust", adjustAdminCredits);
router.get("/credits/ledger", getAdminCreditsLedger);
router.get("/subscriptions", getAdminSubscriptions);
router.get("/payments", getAdminPayments);
router.get("/payments/export", exportAdminPaymentsCsv);
router.post("/payments/reconcile", reconcileSubscriptionAdmin);
router.get("/generations", getAdminGenerations);
router.get("/audit-logs", getAdminAuditLogs);
router.get("/settings", getAdminSettings);
router.get("/usage", getAdminApiUsage);

export default router;
