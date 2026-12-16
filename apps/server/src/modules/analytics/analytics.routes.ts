import { Router } from "express";
import { auth } from "../../shared/middleware/auth.js";
import { analyticsController } from "./analytics.controller.js";

export const analyticsRoutes = Router();

analyticsRoutes.use(auth);
analyticsRoutes.get("/skills", analyticsController.listSkills);
