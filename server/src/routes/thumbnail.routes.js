import express from "express";
import authMiddleware from "../middleware/auth.middleware.js";
import { 
  generateThumbnail,
  getUserThumbnails,
  getThumbnailById,
  deleteThumbnail,
  toggleFavoriteThumbnail,
  getActiveGenerationJob,
  getGenerationJobById,
 } from "../controllers/thumbnail.controller.js";

const router = express.Router();

router.post(
  "/generate",
  authMiddleware,
  generateThumbnail
);

router.get(
  "/",
  authMiddleware,
  getUserThumbnails
);

router.get(
  "/jobs/active",
  authMiddleware,
  getActiveGenerationJob
);

router.get(
  "/jobs/:jobId",
  authMiddleware,
  getGenerationJobById
);

router.get(
  "/:id",
  authMiddleware,
  getThumbnailById
);

router.patch(
  "/:id/favorite",
  authMiddleware,
  toggleFavoriteThumbnail
);

router.delete(
  "/:id",
  authMiddleware,
  deleteThumbnail
);

export default router;