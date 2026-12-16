import type { InterviewSpeaker } from "@axentra/contracts";

export type BufferedTurn = {
  sequenceNumber: number;
  speaker: InterviewSpeaker;
  transcriptText: string;
  startedOffsetMs: number;
  endedOffsetMs?: number | null;
};

const bufferKey = (interviewId: string) => `axentra:interview-turns:${interviewId}`;
const sessionCredsKey = (interviewId: string) => `axentra:interview-creds:${interviewId}`;

export const loadBufferedTurns = (interviewId: string): BufferedTurn[] => {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(bufferKey(interviewId));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as BufferedTurn[]) : [];
  } catch {
    return [];
  }
};

export const enqueueBufferedTurn = (interviewId: string, turn: BufferedTurn): BufferedTurn[] => {
  const existing = loadBufferedTurns(interviewId).filter((t) => t.sequenceNumber !== turn.sequenceNumber);
  const next = [...existing, turn].sort((a, b) => a.sequenceNumber - b.sequenceNumber);
  if (typeof window !== "undefined") {
    window.localStorage.setItem(bufferKey(interviewId), JSON.stringify(next));
  }
  return next;
};

export const ackBufferedTurn = (interviewId: string, sequenceNumber: number): BufferedTurn[] => {
  const next = loadBufferedTurns(interviewId).filter((t) => t.sequenceNumber !== sequenceNumber);
  if (typeof window !== "undefined") {
    if (next.length === 0) window.localStorage.removeItem(bufferKey(interviewId));
    else window.localStorage.setItem(bufferKey(interviewId), JSON.stringify(next));
  }
  return next;
};

export const clearBufferedTurns = (interviewId: string) => {
  if (typeof window !== "undefined") window.localStorage.removeItem(bufferKey(interviewId));
};

export type StoredProvisionPayload = {
  ephemeralToken: string;
  model: string;
  voiceName: string;
  wsTicket: string;
  elapsedSec?: number;
};

export const stashProvisionPayload = (interviewId: string, payload: StoredProvisionPayload) => {
  if (typeof window !== "undefined") {
    window.sessionStorage.setItem(sessionCredsKey(interviewId), JSON.stringify(payload));
  }
};

export const readProvisionPayload = (interviewId: string): StoredProvisionPayload | null => {
  if (typeof window === "undefined") return null;
  const raw = window.sessionStorage.getItem(sessionCredsKey(interviewId));
  if (!raw) return null;
  try {
    return JSON.parse(raw) as StoredProvisionPayload;
  } catch {
    return null;
  }
};

export const clearProvisionPayload = (interviewId: string) => {
  if (typeof window !== "undefined") window.sessionStorage.removeItem(sessionCredsKey(interviewId));
};

export const getWsBaseUrl = (): string => {
  if (process.env.NEXT_PUBLIC_WS_BASE_URL) return process.env.NEXT_PUBLIC_WS_BASE_URL.replace(/\/$/, "");
  const apiBase = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000/api/v1";
  const url = new URL(apiBase);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  url.pathname = "/ws";
  return url.toString().replace(/\/$/, "");
};
