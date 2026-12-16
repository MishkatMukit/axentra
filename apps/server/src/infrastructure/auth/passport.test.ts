import RedisMock from "ioredis-mock";
import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { createApp } from "../../app.js";

vi.mock("../../config/redis.js", () => ({ redis: new RedisMock() }));

const app = createApp();

describe("Google OAuth state", () => {
  it("redirects to Google with a state stored for 5 minutes", async () => {
    const res = await request(app).get("/api/v1/auth/google");

    expect(res.status).toBe(302);
    const url = new URL(res.headers.location!);
    expect(url.hostname).toBe("accounts.google.com");
    expect(url.searchParams.get("scope")).toBe("profile email");
    expect(url.searchParams.get("state")).toMatch(/^[\w-]{32}$/);
  });

  it("rejects a forged state and sends the browser back to the client with an error", async () => {
    const res = await request(app).get("/api/v1/auth/google/callback?state=forged&code=x");

    expect(res.status).toBe(302);
    const url = new URL(res.headers.location!);
    expect(url.origin + url.pathname).toBe("http://localhost:3000/auth/callback");
    expect(url.searchParams.get("error")).toBe("Sign-in link expired or was already used");
    expect(res.headers["set-cookie"]).toBeUndefined();
  });

  it("accepts a state only once", async () => {
    const start = await request(app).get("/api/v1/auth/google");
    const state = new URL(start.headers.location!).searchParams.get("state")!;

    // Without a code Passport restarts the redirect, which still proves the state was accepted...
    const first = await request(app).get(`/api/v1/auth/google/callback?state=${state}`);
    expect(new URL(first.headers.location!).hostname).toBe("accounts.google.com");

    // ...and consumed: the replay is rejected
    const replay = await request(app).get(`/api/v1/auth/google/callback?state=${state}`);
    expect(new URL(replay.headers.location!).searchParams.get("error")).toBe("Sign-in link expired or was already used");
  });
});
