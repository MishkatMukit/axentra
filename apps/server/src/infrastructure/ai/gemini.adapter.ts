import { GoogleGenAI } from "@google/genai";
import httpStatus from "http-status";
import { z } from "zod";
import config from "../../config/index.js";
import { AppError } from "../../shared/errors.js";
import type { LlmProvider } from "./llm.port.js";

// USD per million tokens. shortcut: list prices for gemini-2.5-flash, used for every GEMINI_MODEL; add a per-model table when switching models.
const PRICE_PER_MTOK = { input: 0.3, output: 2.5 };

let client: GoogleGenAI | undefined;

export const geminiProvider = (): LlmProvider => {
  if (!config.ai.gemini_api_key) throw new AppError("AI is not configured on this server", httpStatus.SERVICE_UNAVAILABLE);
  client ??= new GoogleGenAI({ apiKey: config.ai.gemini_api_key });
  const ai = client;
  return {
    model: config.ai.gemini_model,
    async complete({ systemPrompt, userPrompt, outputSchema }) {
      const res = await ai.models.generateContent({
        model: config.ai.gemini_model,
        contents: userPrompt,
        config: {
          systemInstruction: systemPrompt,
          responseMimeType: "application/json",
          responseJsonSchema: z.toJSONSchema(outputSchema, { io: "input", unrepresentable: "any" }),
        },
      });
      const usage = res.usageMetadata;
      return {
        text: res.text ?? "",
        inputTokens: usage?.promptTokenCount ?? 0,
        // Thinking tokens are billed as output
        outputTokens: (usage?.candidatesTokenCount ?? 0) + (usage?.thoughtsTokenCount ?? 0),
      };
    },
    costUsd: (inputTokens, outputTokens) => (inputTokens * PRICE_PER_MTOK.input + outputTokens * PRICE_PER_MTOK.output) / 1_000_000,
  };
};
