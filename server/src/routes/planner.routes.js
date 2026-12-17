import express from "express";
import authMiddleware from "../middleware/auth.middleware.js";
import {
  getPlannerItems,
  createPlannerItem,
  updatePlannerItem,
  deletePlannerItem,
} from "../controllers/planner.controller.js";

const router = express.Router();

router.use(authMiddleware);

router.get("/", getPlannerItems);
router.post("/", createPlannerItem);
router.patch("/:id", updatePlannerItem);
router.delete("/:id", deletePlannerItem);

export default router;
