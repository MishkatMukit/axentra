import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import passport from "passport";
import config from "./config/index.js";
import { applicationsRoutes } from "./modules/applications/applications.routes.js";
import { analyticsRoutes } from "./modules/analytics/analytics.routes.js";
import { habitsRoutes } from "./modules/habits/habits.routes.js";
import { resumesRoutes } from "./modules/resumes/resumes.routes.js";
import { healthRoutes } from "./modules/health/health.routes.js";
import { identityRoutes } from "./modules/identity/identity.routes.js";
import { interviewsRoutes } from "./modules/interviews/interviews.routes.js";
import { prepRoutes } from "./modules/prep/prep.routes.js";
import { profileRoutes } from "./modules/profile/profile.routes.js";
import { globalErrorHandler } from "./shared/middleware/globalErrorHandler.js";
import { notFound } from "./shared/middleware/notFound.js";
import { requestId } from "./shared/middleware/requestId.js";

export const createApp = () => {
  const app = express();

  app.use(requestId);
  // Credentials so the browser sends the refresh cookie from the client origin
  app.use(cors({ origin: config.cors_origin, credentials: true }));
  app.use(express.json());
  app.use(cookieParser());
  app.use(passport.initialize());

  app.use("/api/v1/health", healthRoutes);
  app.use("/api/v1/auth", identityRoutes);
  app.use("/api/v1/profile", profileRoutes);
  app.use("/api/v1/applications", applicationsRoutes);
  app.use("/api/v1/habits", habitsRoutes);
  app.use("/api/v1/resumes", resumesRoutes);
  app.use("/api/v1/prep", prepRoutes);
  app.use("/api/v1/interviews", interviewsRoutes);
  app.use("/api/v1/analytics", analyticsRoutes);

  app.use(notFound);
  app.use(globalErrorHandler);

  return app;
};
