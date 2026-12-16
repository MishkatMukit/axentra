import RedisMock from "ioredis-mock";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

vi.mock("../../config/redis.js", () => ({ redis: new RedisMock() }));
const create = vi.fn().mockResolvedValue({});
vi.mock("../../config/prisma.js", () => ({ prisma: { aiExecutionLog: { create } } }));

const { createLlm } = await import("./llm.port.js");
const { redis } = await import("../../config/redis.js");

const Out = z.object({ skills: z.array(z.string()) });
const fakeProvider = (...replies: (string | Error)[]) => {
  const complete = vi.fn(async (_req: { userPrompt: string }) => {
    const r = replies.shift()!;
    if (r instanceof Error) throw r;
    return { text: r, inputTokens: 1000, outputTokens: 200 };
  });
  return { model: "fake-model", complete, costUsd: () => 0.01 };
};
const input = { promptVersion: "test.v1", systemPrompt: "sys", userPayload: { jd: "x" }, outputSchema: Out, userId: "u1", module: "applications", operation: "parse_jd" };
const spendKey = () => `ai:spend:${new Date().toISOString().slice(0, 10)}`;

describe("generateStructured", () => {
  beforeEach(async () => {
    create.mockClear();
    await redis.flushall();
  });

  it("retries once on malformed JSON, telling the model what was wrong, and logs both calls", async () => {
    const provider = fakeProvider("not json {", JSON.stringify({ skills: ["sql"] }));
    await expect(createLlm(() => provider).generateStructured(input)).resolves.toEqual({ skills: ["sql"] });
    expect(provider.complete).toHaveBeenCalledTimes(2);
    expect(provider.complete.mock.calls[1]![0].userPrompt).toMatch(/rejected: The reply was not valid JSON/);
    expect(create.mock.calls.map((c) => c[0].data.succeeded)).toEqual([false, true]);
    expect(create.mock.calls[0]![0].data).toMatchObject({ userId: "u1", model: "fake-model", promptVersion: "test.v1", inputTokens: 1000, outputTokens: 200 });
    expect(Number(await redis.get(spendKey()))).toBeCloseTo(0.02);
  });

  it("gives up with 502 when the retry is also off-schema", async () => {
    const provider = fakeProvider(JSON.stringify({ skills: "sql" }), JSON.stringify({}));
    await expect(createLlm(() => provider).generateStructured(input)).rejects.toMatchObject({ statusCode: 502 });
    expect(provider.complete.mock.calls[1]![0].userPrompt).toMatch(/skills: /);
    expect(create).toHaveBeenCalledTimes(2);
  });

  it("refuses with 429 once the daily budget is spent, without calling the provider", async () => {
    await redis.set(spendKey(), "5");
    const provider = fakeProvider(JSON.stringify({ skills: [] }));
    await expect(createLlm(() => provider).generateStructured(input)).rejects.toMatchObject({ statusCode: 429 });
    expect(provider.complete).not.toHaveBeenCalled();
  });

  it("logs a failed row when the provider call throws", async () => {
    const provider = fakeProvider(new Error("network down"));
    await expect(createLlm(() => provider).generateStructured(input)).rejects.toThrow("network down");
    expect(create).toHaveBeenCalledWith({ data: expect.objectContaining({ succeeded: false, inputTokens: 0 }) });
  });
});
