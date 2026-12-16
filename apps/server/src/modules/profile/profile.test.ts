import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { createApp } from "../../app.js";
import { signAccessToken } from "../../infrastructure/auth/jwt.js";
import { profileFacade } from "./index.js";
import { profileRepository } from "./profile.repository.js";

vi.mock("./profile.repository.js", () => ({
  profileRepository: { findByUserId: vi.fn(), updateByUserId: vi.fn(), findSchedulePreferences: vi.fn() },
}));

describe("profileFacade.getSchedulePreferences", () => {
  it("returns the user's timezone and cutoff", async () => {
    vi.mocked(profileRepository.findSchedulePreferences).mockResolvedValue({ timezone: "Europe/Berlin", dayCutoffHour: 3 });

    await expect(profileFacade.getSchedulePreferences("u1")).resolves.toEqual({ timezone: "Europe/Berlin", dayCutoffHour: 3 });
    expect(profileRepository.findSchedulePreferences).toHaveBeenCalledWith("u1");
  });

  it("throws 404 when the profile is missing", async () => {
    vi.mocked(profileRepository.findSchedulePreferences).mockResolvedValue(null);

    await expect(profileFacade.getSchedulePreferences("u1")).rejects.toMatchObject({ statusCode: 404 });
  });
});

describe("PATCH /profile/me", () => {
  const app = createApp();

  it("requires a token", async () => {
    expect((await request(app).patch("/api/v1/profile/me").send({})).status).toBe(401);
  });

  it("rejects an unknown time zone before touching the database", async () => {
    const token = await signAccessToken("u1");
    const res = await request(app)
      .patch("/api/v1/profile/me")
      .set("Authorization", `Bearer ${token}`)
      .send({ timezone: "Mars/Olympus" });

    expect(res.status).toBe(400);
    expect(res.body.message).toBe("timezone: Unknown time zone");
    expect(profileRepository.updateByUserId).not.toHaveBeenCalled();
  });
});
