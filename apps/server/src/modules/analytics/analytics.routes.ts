import { AiUsageQuerySchema, ReadinessQuerySchema } from "@axentra/contracts";
import { Router } from "express";
import { auth } from "../../shared/middleware/auth.js";
import { validate } from "../../shared/middleware/validate.js";
import { analyticsController } from "./analytics.controller.js";

export const analyticsRoutes = Router();

analyticsRoutes.use(auth);
analyticsRoutes.get("/skills", analyticsController.listSkills);
analyticsRoutes.get("/readiness", validate(ReadinessQuerySchema, "query"), analyticsController.getReadiness);
analyticsRoutes.get("/ai-usage", validate(AiUsageQuerySchema, "query"), analyticsController.getAiUsage);
