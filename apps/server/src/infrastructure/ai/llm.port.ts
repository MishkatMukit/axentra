import httpStatus from "http-status";
import type { z } from "zod";
import { logger } from "../../config/logger.js";
import { prisma } from "../../config/prisma.js";
import { AppError } from "../../shared/errors.js";
import { assertAiBudget, recordAiSpend } from "./budget.js";

export type LlmCompletion = { text: string; inputTokens: number; outputTokens: number };

// What a provider adapter (Gemini today) must implement
export type LlmProvider = {
  model: string;
  complete: (req: { systemPrompt: string; userPrompt: string; outputSchema: z.ZodType }) => Promise<LlmCompletion>;
  costUsd: (inputTokens: number, outputTokens: number) => number;
};

export type GenerateStructuredInput<T> = {
  promptVersion: string;
  systemPrompt: string;
  userPayload: unknown;
  outputSchema: z.ZodType<T>;
  userId: string;
  module: string;
  operation: string;
};

export type ReasoningLlmPort = { generateStructured: <T>(input: GenerateStructuredInput<T>) => Promise<T> };

const parseOutput = <T>(text: string, schema: z.ZodType<T>): { data: T } | { error: string } => {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { error: "The reply was not valid JSON." };
  }
  const result = schema.safeParse(json);
  return result.success ? { data: result.data } : { error: result.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") };
};

export const createLlm = (getProvider: () => LlmProvider): ReasoningLlmPort => ({
  async generateStructured<T>(input: GenerateStructuredInput<T>): Promise<T> {
    const provider = getProvider();
    const basePrompt = JSON.stringify(input.userPayload);
    let userPrompt = basePrompt;
    let lastError = "";

    // First try plus one self-correction retry that tells the model what was wrong (spec section 8)
    for (let attempt = 1; attempt <= 2; attempt++) {
      await assertAiBudget();
      const started = Date.now();
      let completion: LlmCompletion | undefined;
      let parsed: { data: T } | { error: string } = { error: "provider call failed" };
      try {
        completion = await provider.complete({ systemPrompt: input.systemPrompt, userPrompt, outputSchema: input.outputSchema });
        parsed = parseOutput(completion.text, input.outputSchema);
      } finally {
        const cost = completion ? provider.costUsd(completion.inputTokens, completion.outputTokens) : 0;
        await Promise.all([
          cost > 0 && recordAiSpend(cost),
          prisma.aiExecutionLog.create({
            data: {
              userId: input.userId,
              module: input.module,
              operation: input.operation,
              model: provider.model,
              promptVersion: input.promptVersion,
              inputTokens: completion?.inputTokens ?? 0,
              outputTokens: completion?.outputTokens ?? 0,
              latencyMs: Date.now() - started,
              estimatedCostUsd: cost,
              succeeded: "data" in parsed,
            },
          }),
        ]).catch((err) => logger.error({ err }, "AI execution log not written"));
      }
      if ("data" in parsed) return parsed.data;
      lastError = parsed.error;
      userPrompt = `${basePrompt}\n\nYour previous reply was rejected: ${lastError}\nReply again with only JSON that matches the schema.`;
    }

    logger.warn({ module: input.module, operation: input.operation, lastError }, "LLM output invalid after retry");
    throw new AppError("The AI response was not in the expected format", httpStatus.BAD_GATEWAY);
  },
});
