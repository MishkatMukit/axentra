import { CreateInterviewSchema, ListInterviewsQuerySchema } from "@axentra/contracts";
import { Router } from "express";
import { auth } from "../../shared/middleware/auth.js";
import { idempotency } from "../../shared/middleware/idempotency.js";
import { validate } from "../../shared/middleware/validate.js";
import { interviewsController } from "./interviews.controller.js";

export const interviewsRoutes = Router();

interviewsRoutes.use(auth);
interviewsRoutes.get("/", validate(ListInterviewsQuerySchema, "query"), interviewsController.list);
interviewsRoutes.post("/", idempotency, validate(CreateInterviewSchema), interviewsController.provision);
interviewsRoutes.get("/:id", interviewsController.get);
interviewsRoutes.post("/:id/end", interviewsController.end);
interviewsRoutes.post("/:id/resume", interviewsController.resume);
interviewsRoutes.post("/:id/re-evaluate", interviewsController.reEvaluate);
