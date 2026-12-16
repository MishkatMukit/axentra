import { geminiProvider } from "./gemini.adapter.js";
import { createLlm } from "./llm.port.js";

export type { GenerateStructuredInput, ReasoningLlmPort } from "./llm.port.js";
export const llm = createLlm(geminiProvider);
