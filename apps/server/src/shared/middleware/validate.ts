import type { RequestHandler } from "express";
import type { ZodType } from "zod";

// Parses req.body (default) or req.query and replaces it with the parsed value
export const validate =
  (schema: ZodType, source: "body" | "query" = "body"): RequestHandler =>
  (req, _res, next) => {
    // parse throws ZodError on failure; globalErrorHandler maps it to 400
    const parsed = schema.parse(req[source]);
    // Express 5 exposes req.query as a getter, so redefine it instead of assigning
    Object.defineProperty(req, source, { value: parsed, writable: true, configurable: true, enumerable: true });
    next();
  };
