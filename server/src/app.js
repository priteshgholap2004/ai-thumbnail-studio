import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import requestIdMiddleware from "./middleware/requestId.middleware.js";
import logger from "./middleware/logger.middleware.js";
import {
  securityHeaders,
  sanitizeNoSqlPayload,
} from "./middleware/security.middleware.js";
import usageTracker from "./middleware/usageTracker.middleware.js";
import authRoutes from "./routes/auth.routes.js";
import userRoutes from "./routes/user.routes.js";
import thumbnailRoutes from "./routes/thumbnail.routes.js";
import creatorRoutes from "./routes/creator.routes.js";
import plannerRoutes from "./routes/planner.routes.js";
import adminRoutes from "./routes/admin.routes.js";
import errorHandler, { notFoundHandler } from "./middleware/error.middleware.js";

const app = express();

app.disable("x-powered-by");
app.set("trust proxy", 1);

const allowedOrigins = String(process.env.CLIENT_URL || "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

// Security & traceability middleware
app.use(securityHeaders);
app.use(requestIdMiddleware);
app.use(logger);
app.use(usageTracker);

// Body parsing & NoSQL operator sanitization
app.use(express.json({ limit: "1mb" }));
app.use(sanitizeNoSqlPayload);
app.use(cookieParser());

// CORS
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.length === 0 || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
    exposedHeaders: ["X-Request-Id"],
  })
);

app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/thumbnails", thumbnailRoutes);
app.use("/api/creator", creatorRoutes);
app.use("/api/planner", plannerRoutes);
app.use("/api/admin", adminRoutes);

// Home Route
app.get("/", (_req, res) => {
  res.send("AI Thumbnail Studio Backend is Running.");
});

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
