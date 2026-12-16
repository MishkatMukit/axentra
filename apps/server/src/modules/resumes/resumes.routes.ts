import { CreateResumeSchema, CreateResumeVersionSchema } from "@axentra/contracts";
import { Router } from "express";
import { auth } from "../../shared/middleware/auth.js";
import { validate } from "../../shared/middleware/validate.js";
import { resumesController } from "./resumes.controller.js";

export const resumesRoutes = Router();

resumesRoutes.use(auth);
resumesRoutes.get("/", resumesController.list);
resumesRoutes.post("/", validate(CreateResumeSchema), resumesController.create);
// Static segments must stay above the /:docId routes (spec section 7)
resumesRoutes.get("/versions/:versionId", resumesController.getVersion);
resumesRoutes.get("/versions/:versionId/download", resumesController.download);
resumesRoutes.get("/:docId", resumesController.getDocument);
resumesRoutes.post("/:docId/versions", validate(CreateResumeVersionSchema), resumesController.createVersion);
