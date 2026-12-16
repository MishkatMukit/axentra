import { z } from "zod";

// Page-based pagination (spec section 7): ?page=1&limit=20, limit at most 100
export const PaginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const PageMetaSchema = z.object({ page: z.number(), limit: z.number(), total: z.number() });

// Calendar dates travel as YYYY-MM-DD strings
export const DateStringSchema = z.iso.date();

export type PaginationQuery = z.infer<typeof PaginationQuerySchema>;
export type PageMeta = z.infer<typeof PageMetaSchema>;
