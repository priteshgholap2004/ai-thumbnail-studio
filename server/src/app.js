import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import requestIdMiddleware from "./middleware/requestId.middleware.js";
import logger from "./middleware/logger.middleware.js";
import authRoutes from "./routes/auth.routes.js";
import userRoutes from "./routes/user.routes.js";
import thumbnailRoutes from "./routes/thumbnail.routes.js";
import creatorRoutes from "./routes/creator.routes.js";
import errorHandler, { notFoundHandler } from "./middleware/error.middleware.js";

const app = express();

app.set("trust proxy", 1);

// Traceability & request logging
app.use(requestIdMiddleware);
app.use(logger);

// Middleware
app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());

// CORS
app.use(
  cors({
    origin: process.env.CLIENT_URL,
    credentials: true,
    exposedHeaders: ["X-Request-Id"],
  })
);

app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/thumbnails", thumbnailRoutes);
app.use("/api/creator", creatorRoutes);

// Home Route
app.get("/", (_req, res) => {
  res.send("AI Thumbnail Studio Backend is Running.");
});

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
