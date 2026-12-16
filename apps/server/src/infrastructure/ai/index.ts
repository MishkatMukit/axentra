import { geminiProvider } from "./gemini.adapter.js";
import { geminiVoiceSession } from "./gemini-voice.adapter.js";
import { createLlm } from "./llm.port.js";

export type { GenerateStructuredInput, ReasoningLlmPort } from "./llm.port.js";
export type { VoiceSessionPort } from "./voice.port.js";
export const llm = createLlm(geminiProvider);
export const voiceSession = geminiVoiceSession;
