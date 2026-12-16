import { LoginSchema, RegisterSchema, SetPasswordSchema } from "@axentra/contracts";
import { Router } from "express";
import { googleAuth } from "../../infrastructure/auth/passport.js";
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
identityRoutes.post("/set-password", authLimit, auth, validate(SetPasswordSchema), identityController.setPassword);

// Static paths, registered before any :param route (spec section 7)
identityRoutes.get("/google", authLimit, ...googleAuth.start, identityController.googleError);
identityRoutes.get("/google/callback", authLimit, ...googleAuth.callback, identityController.googleCallback, identityController.googleError);
