import { GoogleGenAI, Modality } from "@google/genai";
import httpStatus from "http-status";
import config from "../../config/index.js";
import { AppError } from "../../shared/errors.js";
import { assertAiBudget } from "./budget.js";
import type { MintEphemeralSessionInput, VoiceSessionPort } from "./voice.port.js";

let liveClient: GoogleGenAI | undefined;

export const createGeminiVoiceSession = (
  getClient: () => { model: string; createToken: (params: Parameters<GoogleGenAI["authTokens"]["create"]>[0]) => Promise<{ name?: string }> },
): VoiceSessionPort => ({
  provider: "GEMINI_LIVE",
  async mintEphemeralSession(input: MintEphemeralSessionInput) {
    await assertAiBudget();
    const { model, createToken } = getClient();
    const expiresAt = new Date(Date.now() + (input.maxDurationSec + 300) * 1000);
    const newSessionExpireTime = new Date(Date.now() + 60_000).toISOString();

    const token = await createToken({
      config: {
        uses: 1,
        expireTime: expiresAt.toISOString(),
        newSessionExpireTime,
        liveConnectConstraints: {
          model,
          config: {
            responseModalities: [Modality.AUDIO],
            systemInstruction: input.systemInstruction,
            speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: input.voiceName } } },
            inputAudioTranscription: {},
            outputAudioTranscription: {},
          },
        },
      },
    });

    if (!token.name) {
      throw new AppError("Failed to mint Gemini Live ephemeral token", httpStatus.BAD_GATEWAY);
    }

    return {
      provider: "GEMINI_LIVE",
      model,
      ephemeralToken: token.name,
      expiresAt: expiresAt.toISOString(),
      voiceName: input.voiceName,
    };
  },
});

export const geminiVoiceSession = createGeminiVoiceSession(() => {
  if (!config.ai.gemini_api_key) throw new AppError("Voice AI is not configured on this server", httpStatus.SERVICE_UNAVAILABLE);
  liveClient ??= new GoogleGenAI({ apiKey: config.ai.gemini_api_key, httpOptions: { apiVersion: "v1alpha" } });
  return {
    model: config.ai.gemini_voice_model,
    createToken: (params) => liveClient!.authTokens.create(params),
  };
});
