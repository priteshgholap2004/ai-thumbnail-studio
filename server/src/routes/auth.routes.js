import express from "express";
import {
  registerWithOtp,
  verifyEmailOtp,
  resendVerificationOtp,
} from "../controllers/auth.controller.js";
import {
  loginUser,
  logoutUser,
  getProfile,
  forgotPassword,
  resetPassword,
} from "../controllers/user.controller.js";
import authMiddleware from "../middleware/auth.middleware.js";

const router = express.Router();

router.post("/register", registerWithOtp);
router.post("/verify-email", verifyEmailOtp);
router.post("/resend-otp", resendVerificationOtp);

router.post("/login", loginUser);
router.post("/forgot-password", forgotPassword);
router.post("/reset-password/:token", resetPassword);

router.post("/logout", authMiddleware, logoutUser);
router.get("/profile", authMiddleware, getProfile);

export default router;
