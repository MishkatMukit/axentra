import { CreateHabitSchema, UpdateHabitSchema } from "@axentra/contracts";
import { Router } from "express";
import { auth } from "../../shared/middleware/auth.js";
import { validate } from "../../shared/middleware/validate.js";
import { habitsController } from "./habits.controller.js";

export const habitsRoutes = Router();

habitsRoutes.use(auth);
habitsRoutes.get("/", habitsController.list);
habitsRoutes.post("/", validate(CreateHabitSchema), habitsController.create);
// Static segments (/today, /matrix) must stay above the /:id routes (spec section 7)
habitsRoutes.patch("/:id", validate(UpdateHabitSchema), habitsController.update);
habitsRoutes.delete("/:id", habitsController.archive);
