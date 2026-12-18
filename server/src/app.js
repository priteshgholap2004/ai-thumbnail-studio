import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import requestIdMiddleware from "./middleware/requestId.middleware.js";
import logger from "./middleware/logger.middleware.js";
import {
  createCsrfOriginGuard,
  securityHeaders,
  sanitizeNoSqlPayload,
} from "./middleware/security.middleware.js";
import { getAllowedClientOrigins, isOriginAllowed } from "./utils/clientUrl.js";
import usageTracker from "./middleware/usageTracker.middleware.js";
import authRoutes from "./routes/auth.routes.js";
import userRoutes from "./routes/user.routes.js";
import thumbnailRoutes from "./routes/thumbnail.routes.js";
import creatorRoutes from "./routes/creator.routes.js";
import plannerRoutes from "./routes/planner.routes.js";
import adminRoutes from "./routes/admin.routes.js";
import planRoutes from "./routes/plan.routes.js";
import billingRoutes from "./routes/billing.routes.js";
import paymentRoutes from "./routes/payment.routes.js";
import errorHandler, { notFoundHandler } from "./middleware/error.middleware.js";

const app = express();

app.disable("x-powered-by");
app.set("trust proxy", 1);

const allowedOrigins = getAllowedClientOrigins();

// Security & traceability middleware
app.use(securityHeaders);
app.use(requestIdMiddleware);
app.use(logger);
app.use(usageTracker);

// Raw body required strictly on Razorpay webhook endpoint BEFORE JSON parser
app.use(
  "/api/payments/razorpay/webhook",
  express.raw({ type: "application/json", limit: "1mb" })
);

// Body parsing & NoSQL operator sanitization
app.use(express.json({ limit: "1mb" }));
app.use(sanitizeNoSqlPayload);
app.use(cookieParser());

// CORS & CSRF Origin Guard for cookie-authenticated mutations
app.use(
  cors({
    origin(origin, callback) {
      if (isOriginAllowed(origin, allowedOrigins)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
    exposedHeaders: ["X-Request-Id"],
  })
);
app.use(createCsrfOriginGuard(allowedOrigins));

app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/thumbnails", thumbnailRoutes);
app.use("/api/creator", creatorRoutes);
app.use("/api/planner", plannerRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/plans", planRoutes);
app.use("/api/billing", billingRoutes);
app.use("/api/payments", paymentRoutes);

// Home Route
app.get("/", (_req, res) => {
  res.send("AI Thumbnail Studio Backend is Running.");
});

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
