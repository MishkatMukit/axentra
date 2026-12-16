import { CreateCheckInSchema, CreateHabitSchema, MatrixQuerySchema, UpdateHabitSchema } from "@axentra/contracts";
import { Router } from "express";
import { auth } from "../../shared/middleware/auth.js";
import { idempotency } from "../../shared/middleware/idempotency.js";
import { validate } from "../../shared/middleware/validate.js";
import { habitsController } from "./habits.controller.js";

export const habitsRoutes = Router();

habitsRoutes.use(auth);
habitsRoutes.get("/", habitsController.list);
habitsRoutes.post("/", validate(CreateHabitSchema), habitsController.create);
// Static segments must stay above the /:id routes (spec section 7)
habitsRoutes.get("/today", habitsController.today);
habitsRoutes.get("/matrix", validate(MatrixQuerySchema, "query"), habitsController.matrix);
habitsRoutes.patch("/:id", validate(UpdateHabitSchema), habitsController.update);
habitsRoutes.delete("/:id", habitsController.archive);
habitsRoutes.post("/:id/check-ins", idempotency, validate(CreateCheckInSchema), habitsController.addCheckIn);
habitsRoutes.delete("/:id/check-ins/:checkInId", habitsController.removeCheckIn);
