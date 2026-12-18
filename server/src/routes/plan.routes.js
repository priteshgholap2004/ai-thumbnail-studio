import express from "express";
import { getPublicPlansCatalog } from "../config/plans.config.js";

const router = express.Router();

router.get("/", (_req, res) => {
  return res.status(200).json({
    success: true,
    data: getPublicPlansCatalog(),
  });
});

export default router;
