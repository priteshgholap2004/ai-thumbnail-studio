import express from "express";
import authMiddleware from "../middleware/auth.middleware.js";
import adminMiddleware from "../middleware/admin.middleware.js";
import {
  getAdminOverview,
  getAdminUsers,
  updateAdminUserCredits,
  updateAdminUserRole,
  getAdminApiUsage,
} from "../controllers/admin.controller.js";

const router = express.Router();

router.use(authMiddleware, adminMiddleware);

router.get("/overview", getAdminOverview);
router.get("/users", getAdminUsers);
router.patch("/users/:id/credits", updateAdminUserCredits);
router.patch("/users/:id/role", updateAdminUserRole);
router.get("/usage", getAdminApiUsage);

export default router;
