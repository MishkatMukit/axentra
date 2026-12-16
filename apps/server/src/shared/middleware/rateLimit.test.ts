import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../app.js";
import { clearRateLimitStore } from "./rateLimit.js";

describe("auth rate limit", () => {
  beforeEach(() => clearRateLimitStore());
  it("returns 429 on the 11th login in a minute", async () => {
    const app = createApp();
    // Empty bodies fail validation (400) after the limiter has counted them, so no database is needed
    for (let i = 0; i < 10; i++) {
      const res = await request(app).post("/api/v1/auth/login").send({});
      expect(res.status).toBe(400);
    }

    const res = await request(app).post("/api/v1/auth/login").send({});

    expect(res.status).toBe(429);
    expect(res.headers["retry-after"]).toBe("60");
    expect(res.body).toMatchObject({ success: false, statusCode: 429 });
  });
});
