import {
  CreateApplicationSchema,
  ListApplicationsQuerySchema,
  UpdateApplicationSchema,
  UpdateStatusSchema,
} from "@axentra/contracts";
import { Router } from "express";
import { auth } from "../../shared/middleware/auth.js";
import { validate } from "../../shared/middleware/validate.js";
import { applicationsController } from "./applications.controller.js";

export const applicationsRoutes = Router();

applicationsRoutes.use(auth);
applicationsRoutes.get("/", validate(ListApplicationsQuerySchema, "query"), applicationsController.list);
applicationsRoutes.post("/", validate(CreateApplicationSchema), applicationsController.create);
// Static segments must stay above the /:id routes (spec section 7)
applicationsRoutes.get("/funnel", applicationsController.funnel);
applicationsRoutes.get("/:id", applicationsController.get);
applicationsRoutes.patch("/:id", validate(UpdateApplicationSchema), applicationsController.update);
applicationsRoutes.delete("/:id", applicationsController.remove);
applicationsRoutes.patch("/:id/status", validate(UpdateStatusSchema), applicationsController.changeStatus);
