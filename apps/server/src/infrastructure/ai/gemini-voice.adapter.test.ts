import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppError } from "../../shared/errors.js";
import { resetAiSpend } from "./budget.js";

const { createGeminiVoiceSession } = await import("./gemini-voice.adapter.js");

describe("createGeminiVoiceSession", () => {
  beforeEach(() => {
    resetAiSpend();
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
    resetAiSpend(5);
    const createToken = vi.fn();
    const port = createGeminiVoiceSession(() => ({ model: "gemini-4-live", createToken }));

    await expect(
      port.mintEphemeralSession({ systemInstruction: "Test", voiceName: "Puck", maxDurationSec: 600 }),
    ).rejects.toMatchObject({ statusCode: 429 } satisfies Partial<AppError>);
    expect(createToken).not.toHaveBeenCalled();
  });
});
