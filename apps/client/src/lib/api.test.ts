import { afterEach, describe, expect, it, vi } from "vitest";
import { api, refreshSession, setAccessToken } from "./api";

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const session = (token: string) => ({ data: { user: { id: "u1" }, accessToken: token } });

afterEach(() => {
  vi.unstubAllGlobals();
  setAccessToken(null);
});

describe("api client", () => {
  it("shares one refresh between parallel callers", async () => {
    const fetchMock = vi.fn(async () => json(200, session("t1")));
    vi.stubGlobal("fetch", fetchMock);

    const [a, b] = await Promise.all([refreshSession(), refreshSession()]);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(a?.accessToken).toBe("t1");
    expect(b).toBe(a);
  });

  it("refreshes once on a 401 and retries with the new token", async () => {
    setAccessToken("expired");
    const fetchMock = vi.fn(async (url: string, init: RequestInit) => {
      if (url.endsWith("/auth/refresh")) return json(200, session("fresh"));
      const auth = (init.headers as Record<string, string>).Authorization;
      return auth === "Bearer fresh" ? json(200, { data: { ok: true } }) : json(401, { message: "expired" });
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(api("/profile/me")).resolves.toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("surfaces the API error message when refresh fails", async () => {
    setAccessToken("expired");
    vi.stubGlobal("fetch", vi.fn(async (url: string) =>
      url.endsWith("/auth/refresh") ? json(401, {}) : json(401, { message: "Invalid or expired access token" }),
    ));

    await expect(api("/profile/me")).rejects.toMatchObject({ status: 401, message: "Invalid or expired access token" });
  });
});
