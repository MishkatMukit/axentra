import { CreatePrepSessionSchema, ListPrepSessionsQuerySchema, SavePrepResponseSchema } from "@axentra/contracts";
import { Router } from "express";
import { auth } from "../../shared/middleware/auth.js";
import { idempotency } from "../../shared/middleware/idempotency.js";
import { validate } from "../../shared/middleware/validate.js";
import { prepController } from "./prep.controller.js";

export const prepRoutes = Router();

prepRoutes.use(auth);
prepRoutes.get("/sessions", validate(ListPrepSessionsQuerySchema, "query"), prepController.listSessions);
prepRoutes.post("/sessions", idempotency, validate(CreatePrepSessionSchema), prepController.createSession);
prepRoutes.get("/sessions/:id", prepController.getSession);
prepRoutes.patch("/sessions/:id/items/:itemId", validate(SavePrepResponseSchema), prepController.saveResponse);
prepRoutes.post("/sessions/:id/submit", idempotency, prepController.submitSession);
