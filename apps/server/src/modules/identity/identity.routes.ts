import { LoginSchema, RegisterSchema } from "@axentra/contracts";
import { Router } from "express";
import { auth } from "../../shared/middleware/auth.js";
import { rateLimit } from "../../shared/middleware/rateLimit.js";
import { validate } from "../../shared/middleware/validate.js";
import { identityController } from "./identity.controller.js";

export const identityRoutes = Router();

// 10 req/min per IP on credential endpoints (spec section 8). Refresh runs on every page load, so it is not limited.
const authLimit = rateLimit({ name: "auth", limit: 10, windowMs: 60_000 });

identityRoutes.post("/register", authLimit, validate(RegisterSchema), identityController.register);
identityRoutes.post("/login", authLimit, validate(LoginSchema), identityController.login);
identityRoutes.post("/refresh", identityController.refresh);
identityRoutes.post("/logout", identityController.logout);
identityRoutes.get("/me", auth, identityController.me);
