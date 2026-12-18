import express from "express";
import authMiddleware from "../middleware/auth.middleware.js";
import {
  cancelActiveSubscription,
  changeSubscriptionPlan,
  createSubscription,
  getRazorpayCheckoutConfig,
  handleRazorpayWebhook,
  reconcileMySubscription,
  verifySubscriptionPayment,
} from "../controllers/payment.controller.js";

const router = express.Router();

// Razorpay server-to-server webhook (raw body mounted in app.js before express.json)
router.post("/razorpay/webhook", handleRazorpayWebhook);

// Safe public test-mode configuration (returns keyId ONLY when valid rzp_test_*)
router.get("/razorpay/config", getRazorpayCheckoutConfig);

router.use(authMiddleware);
router.post("/subscriptions", createSubscription);
router.post("/subscriptions/verify", verifySubscriptionPayment);
router.post("/subscriptions/cancel", cancelActiveSubscription);
router.post("/subscriptions/change-plan", changeSubscriptionPlan);
router.post("/subscriptions/reconcile", reconcileMySubscription);

export default router;
