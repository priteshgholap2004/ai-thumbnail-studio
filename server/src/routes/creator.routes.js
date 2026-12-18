import express from "express";
import authMiddleware from "../middleware/auth.middleware.js";
import {
  generateTitles,
  generateDescription,
  generateTags,
  generateEnhancedPrompt,
  generateContentPackage,
  generateBatchTitles,
} from "../controllers/creator.controller.js";

const router = express.Router();

router.use(authMiddleware);

router.post("/titles", generateTitles);
router.post("/description", generateDescription);
router.post("/tags", generateTags);
router.post("/enhance-prompt", generateEnhancedPrompt);
router.post("/package", generateContentPackage);
router.post("/batch-titles", generateBatchTitles);

export default router;
