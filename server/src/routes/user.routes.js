import express from "express";
import {
  registerUser,
  loginUser,
  logoutUser,
  getProfile,
  updateProfile,
  changePassword,
  updateBrandKit,
  updateBrandKits,
  forgotPassword,
  resetPassword,
} from "../controllers/user.controller.js";
import authMiddleware from "../middleware/auth.middleware.js";
import { testEmail } from "../controllers/email.controller.js";

const router = express.Router();

router.post("/register", registerUser);
router.post("/login", loginUser);
router.post("/forgot-password", forgotPassword);
router.post("/reset-password/:token", resetPassword);

router.post("/logout", authMiddleware, logoutUser);
router.get("/profile", authMiddleware, getProfile);
router.patch("/profile", authMiddleware, updateProfile);
router.post("/change-password", authMiddleware, changePassword);
router.patch("/brand-kit", authMiddleware, updateBrandKit);
router.patch("/brand-kits", authMiddleware, updateBrandKits);

router.post("/test-email", authMiddleware, testEmail);

export default router;
