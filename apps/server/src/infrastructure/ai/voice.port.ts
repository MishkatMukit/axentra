import type { VoiceSessionCredentials } from "@axentra/contracts";

export type MintEphemeralSessionInput = {
  systemInstruction: string;
  voiceName: string;
  maxDurationSec: number;
};

export type VoiceSessionPort = {
  provider: VoiceSessionCredentials["provider"];
  mintEphemeralSession: (input: MintEphemeralSessionInput) => Promise<VoiceSessionCredentials>;
};
