import RedisMock from "ioredis-mock";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppError } from "../../shared/errors.js";

const redis = new RedisMock();
vi.mock("../../config/redis.js", () => ({ redis }));

const { createGeminiVoiceSession } = await import("./gemini-voice.adapter.js");

describe("createGeminiVoiceSession", () => {
  beforeEach(async () => {
    await redis.flushall();
  });

  it("mints a single-use constrained Gemini Live token", async () => {
    const createToken = vi.fn(async () => ({ name: "auth_tokens/test_123" }));
    const port = createGeminiVoiceSession(() => ({ model: "gemini-4-live", createToken }));

    const result = await port.mintEphemeralSession({
      systemInstruction: "You are a Senior Software Engineer.",
      voiceName: "Puck",
      maxDurationSec: 600,
    });

    expect(result).toMatchObject({
      provider: "GEMINI_LIVE",
      model: "gemini-4-live",
      ephemeralToken: "auth_tokens/test_123",
      voiceName: "Puck",
    });
    expect(createToken).toHaveBeenCalledWith({
      config: expect.objectContaining({
        uses: 1,
        liveConnectConstraints: expect.objectContaining({
          model: "gemini-4-live",
          config: expect.objectContaining({
            responseModalities: ["AUDIO"],
            systemInstruction: "You are a Senior Software Engineer.",
            inputAudioTranscription: {},
            outputAudioTranscription: {},
          }),
        }),
      }),
    });
  });

  it("rejects with 429 when daily AI budget is exhausted", async () => {
    const spendKey = `ai:spend:${new Date().toISOString().slice(0, 10)}`;
    await redis.set(spendKey, "5.0");
    const createToken = vi.fn();
    const port = createGeminiVoiceSession(() => ({ model: "gemini-4-live", createToken }));

    await expect(
      port.mintEphemeralSession({ systemInstruction: "Test", voiceName: "Puck", maxDurationSec: 600 }),
    ).rejects.toMatchObject({ statusCode: 429 } satisfies Partial<AppError>);
    expect(createToken).not.toHaveBeenCalled();
  });
});
