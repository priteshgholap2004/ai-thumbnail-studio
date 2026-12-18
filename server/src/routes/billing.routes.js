import express from "express";
import authMiddleware from "../middleware/auth.middleware.js";
import { getBillingSummary } from "../controllers/billing.controller.js";

const router = express.Router();

router.use(authMiddleware);
router.get("/summary", getBillingSummary);

export default router;
