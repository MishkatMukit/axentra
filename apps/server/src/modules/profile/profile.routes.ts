import { UpdateProfileSchema } from "@axentra/contracts";
import { Router } from "express";
import { auth } from "../../shared/middleware/auth.js";
import { validate } from "../../shared/middleware/validate.js";
import { profileController } from "./profile.controller.js";

export const profileRoutes = Router();

profileRoutes.use(auth);
profileRoutes.get("/me", profileController.getMe);
profileRoutes.patch("/me", validate(UpdateProfileSchema), profileController.updateMe);
