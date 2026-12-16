import {
  ApproveTailorRunSchema,
  CreateResumeSchema,
  CreateResumeVersionSchema,
  CreateTailorRunSchema,
  ListTailorRunsQuerySchema,
} from "@axentra/contracts";
import { Router } from "express";
import { auth } from "../../shared/middleware/auth.js";
import { idempotency } from "../../shared/middleware/idempotency.js";
import { validate } from "../../shared/middleware/validate.js";
import { resumesController } from "./resumes.controller.js";

export const resumesRoutes = Router();

resumesRoutes.use(auth);
resumesRoutes.get("/", resumesController.list);
resumesRoutes.post("/", validate(CreateResumeSchema), resumesController.create);
// Static segments must stay above the /:docId routes (spec section 7)
resumesRoutes.get("/tailor-runs", validate(ListTailorRunsQuerySchema, "query"), resumesController.listTailorRuns);
resumesRoutes.get("/tailor-runs/:runId", resumesController.getTailorRun);
resumesRoutes.post("/tailor-runs/:runId/approve", idempotency, validate(ApproveTailorRunSchema), resumesController.approveTailorRun);
resumesRoutes.post("/versions/:versionId/tailor", idempotency, validate(CreateTailorRunSchema), resumesController.requestTailor);
resumesRoutes.get("/versions/:versionId", resumesController.getVersion);
resumesRoutes.get("/versions/:versionId/download", resumesController.download);
resumesRoutes.get("/:docId", resumesController.getDocument);
resumesRoutes.post("/:docId/versions", validate(CreateResumeVersionSchema), resumesController.createVersion);
