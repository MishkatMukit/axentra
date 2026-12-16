import { describe, expect, it, vi } from "vitest";

const creds = vi.hoisted(() => ({ value: { cloud_name: "demo", api_key: "123", api_secret: "secret" } as Record<string, string | undefined> }));
vi.mock("../../config/index.js", async (importOriginal) => {
  const real = ((await importOriginal()) as { default: object }).default;
  return { default: { ...real, get cloudinary() { return creds.value; } } };
});

const { cloudinaryStorage } = await import("./cloudinary.adapter.js");

describe("cloudinaryStorage.getSignedDownloadUrl", () => {
  it("signs an authenticated raw download that expires in the given time", async () => {
    const before = Math.floor(Date.now() / 1000);
    const { url, expiresAt } = await cloudinaryStorage.getSignedDownloadUrl({
      storageKey: "axentra/u1/resumes/v1.pdf",
      assetKind: "DOCUMENT",
      format: "pdf",
      ttlSeconds: 300,
      asAttachment: true,
    });
    const q = new URL(url).searchParams;
    expect(new URL(url).pathname).toBe("/v1_1/demo/raw/download");
    expect(q.get("type")).toBe("authenticated");
    expect(q.get("public_id")).toBe("axentra/u1/resumes/v1.pdf");
    expect(q.get("signature")).toBeTruthy();
    expect(Number(q.get("expires_at")) - before).toBeGreaterThanOrEqual(299);
    expect(Number(q.get("expires_at")) - before).toBeLessThanOrEqual(301);
    expect(expiresAt.getTime()).toBe(Number(q.get("expires_at")) * 1000 + (expiresAt.getTime() % 1000));
  });

  it("answers 503 when Cloudinary keys are missing", async () => {
    creds.value = { cloud_name: undefined, api_key: undefined, api_secret: undefined };
    await expect(
      cloudinaryStorage.getSignedDownloadUrl({ storageKey: "k", assetKind: "DOCUMENT", format: "pdf", ttlSeconds: 300 }),
    ).rejects.toMatchObject({ statusCode: 503 });
  });
});
