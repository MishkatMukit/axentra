"use client";

import type { InterviewSpeaker, InterviewTurn, WsServerMessage } from "@axentra/contracts";
import { GoogleGenAI, type LiveServerMessage, Modality, type Session } from "@google/genai";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ackBufferedTurn,
  type BufferedTurn,
  enqueueBufferedTurn,
  getWsBaseUrl,
  loadBufferedTurns,
  type StoredProvisionPayload,
} from "./turn-buffer";

const WAVEFORM_BARS = 16;
const ZERO_WAVEFORM = Array.from({ length: WAVEFORM_BARS }, () => 0.12);

const bytesToBase64 = (bytes: Uint8Array) => {
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(bin);
};

const base64ToInt16 = (b64: string) => {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Int16Array(bytes.buffer);
};

const downsampleTo16kPcmBase64 = (input: Float32Array, sourceRate: number) => {
  const targetRate = 16000;
  const ratio = sourceRate / targetRate;
  const length = Math.max(1, Math.floor(input.length / ratio));
  const pcm = new Int16Array(length);
  for (let i = 0; i < length; i++) {
    const sample = Math.max(-1, Math.min(1, input[Math.floor(i * ratio)] ?? 0));
    pcm[i] = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
  }
  return bytesToBase64(new Uint8Array(pcm.buffer));
};

export type LiveTranscriptItem = {
  sequenceNumber: number;
  speaker: InterviewSpeaker;
  transcriptText: string;
  startedOffsetMs: number;
  acked: boolean;
};

export type VoiceConnectionStatus = "idle" | "connecting" | "live" | "error";

export function useVoiceSession(interviewId: string, initialTurns: InterviewTurn[], initialElapsedSec: number) {
  const [status, setStatus] = useState<VoiceConnectionStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(initialElapsedSec);
  const [timeWarningSec, setTimeWarningSec] = useState<number | null>(null);
  const [waveform, setWaveform] = useState<number[]>(ZERO_WAVEFORM);
  const [turns, setTurns] = useState<LiveTranscriptItem[]>(() => {
    const map = new Map<number, LiveTranscriptItem>();
    for (const t of initialTurns) {
      map.set(t.sequenceNumber, {
        sequenceNumber: t.sequenceNumber,
        speaker: t.speaker,
        transcriptText: t.transcriptText,
        startedOffsetMs: t.startedOffsetMs,
        acked: true,
      });
    }
    for (const b of loadBufferedTurns(interviewId)) {
      if (!map.has(b.sequenceNumber)) {
        map.set(b.sequenceNumber, {
          sequenceNumber: b.sequenceNumber,
          speaker: b.speaker,
          transcriptText: b.transcriptText,
          startedOffsetMs: b.startedOffsetMs,
          acked: false,
        });
      }
    }
    return [...map.values()].sort((a, b) => a.sequenceNumber - b.sequenceNumber);
  });

  const wsRef = useRef<WebSocket | null>(null);
  const liveRef = useRef<Session | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const heartbeatRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const clockRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const mutedRef = useRef(false);
  const nextSeqRef = useRef(
    Math.max(
      0,
      ...initialTurns.map((t) => t.sequenceNumber),
      ...loadBufferedTurns(interviewId).map((t) => t.sequenceNumber),
    ) + 1,
  );
  const elapsedRef = useRef(initialElapsedSec);
  const nextPlayTimeRef = useRef(0);
  const scheduledSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const pendingSpeakerRef = useRef<{ speaker: InterviewSpeaker; text: string; startedOffsetMs: number } | null>(null);

  const clearPlayback = useCallback(() => {
    for (const src of scheduledSourcesRef.current) {
      try {
        src.stop();
      } catch {
        // already stopped
      }
    }
    scheduledSourcesRef.current.clear();
    nextPlayTimeRef.current = 0;
  }, []);

  const sendTurnOverWs = useCallback((ws: WebSocket | null, turn: BufferedTurn) => {
    if (ws?.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: "turn.finalized", ...turn }));
    }
  }, []);

  const finalizePendingUtterance = useCallback(() => {
    const pending = pendingSpeakerRef.current;
    pendingSpeakerRef.current = null;
    if (!pending || !pending.text.trim()) return;

    const seq = nextSeqRef.current++;
    const turn: BufferedTurn = {
      sequenceNumber: seq,
      speaker: pending.speaker,
      transcriptText: pending.text.trim(),
      startedOffsetMs: pending.startedOffsetMs,
      endedOffsetMs: elapsedRef.current * 1000,
    };
    enqueueBufferedTurn(interviewId, turn);
    setTurns((prev) => [...prev.filter((t) => t.sequenceNumber !== seq), { ...turn, acked: false }].sort((a, b) => a.sequenceNumber - b.sequenceNumber));
    sendTurnOverWs(wsRef.current, turn);
  }, [interviewId, sendTurnOverWs]);

  const appendTranscription = useCallback(
    (speaker: InterviewSpeaker, chunk: string | undefined) => {
      const clean = chunk?.trim();
      if (!clean) return;
      if (pendingSpeakerRef.current && pendingSpeakerRef.current.speaker !== speaker) {
        finalizePendingUtterance();
      }
      if (!pendingSpeakerRef.current) {
        pendingSpeakerRef.current = { speaker, text: clean, startedOffsetMs: elapsedRef.current * 1000 };
      } else {
        pendingSpeakerRef.current.text = `${pendingSpeakerRef.current.text} ${clean}`.trim();
      }
    },
    [finalizePendingUtterance],
  );

  const playPcm24k = useCallback((b64: string) => {
    const ctx = audioCtxRef.current;
    if (!ctx) return;
    const pcm = base64ToInt16(b64);
    const floats = new Float32Array(pcm.length);
    for (let i = 0; i < pcm.length; i++) floats[i] = pcm[i]! / 32768;
    const buffer = ctx.createBuffer(1, floats.length, 24000);
    buffer.copyToChannel(floats, 0);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    const startAt = Math.max(ctx.currentTime, nextPlayTimeRef.current);
    source.start(startAt);
    nextPlayTimeRef.current = startAt + buffer.duration;
    scheduledSourcesRef.current.add(source);
    source.onended = () => scheduledSourcesRef.current.delete(source);
  }, []);

  const disconnect = useCallback(() => {
    finalizePendingUtterance();
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    if (heartbeatRef.current) clearInterval(heartbeatRef.current);
    heartbeatRef.current = null;
    if (clockRef.current) clearInterval(clockRef.current);
    clockRef.current = null;
    clearPlayback();
    liveRef.current?.close();
    liveRef.current = null;
    wsRef.current?.close();
    wsRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    void audioCtxRef.current?.close();
    audioCtxRef.current = null;
    setWaveform(ZERO_WAVEFORM);
    setStatus("idle");
  }, [clearPlayback, finalizePendingUtterance]);

  useEffect(() => () => disconnect(), [disconnect]);

  const connect = useCallback(
    async (creds: StoredProvisionPayload, lastAckedSeq?: number) => {
      if (lastAckedSeq !== undefined) {
        nextSeqRef.current = Math.max(nextSeqRef.current, lastAckedSeq + 1);
      }
      if (creds.elapsedSec !== undefined) {
        elapsedRef.current = Math.max(elapsedRef.current, creds.elapsedSec);
        setElapsedSec(elapsedRef.current);
      }
      setStatus("connecting");
      setError(null);

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        });
        streamRef.current = stream;

        const ctx = new AudioContext();
        audioCtxRef.current = ctx;
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 64;
        const processor = ctx.createScriptProcessor(4096, 1, 1);
        const silentGain = ctx.createGain();
        silentGain.gain.value = 0;

        source.connect(analyser);
        analyser.connect(processor);
        processor.connect(silentGain);
        silentGain.connect(ctx.destination);

        const ws = new WebSocket(`${getWsBaseUrl()}/interviews/${interviewId}?ticket=${encodeURIComponent(creds.wsTicket)}`);
        wsRef.current = ws;

        ws.onopen = () => {
          ws.send(JSON.stringify({ type: "session.started", clientTimestamp: new Date().toISOString() }));
          for (const buffered of loadBufferedTurns(interviewId)) {
            sendTurnOverWs(ws, buffered);
          }
        };

        ws.onmessage = (ev) => {
          const msg = JSON.parse(String(ev.data)) as WsServerMessage;
          if (msg.type === "turn.acked") {
            ackBufferedTurn(interviewId, msg.sequenceNumber);
            setTurns((prev) => prev.map((t) => (t.sequenceNumber === msg.sequenceNumber ? { ...t, acked: true } : t)));
          } else if (msg.type === "session.time_warning") {
            setTimeWarningSec(msg.remainingSeconds);
          } else if (msg.type === "session.error") {
            setError(msg.message);
          }
        };

        const ai = new GoogleGenAI({ apiKey: creds.ephemeralToken, httpOptions: { apiVersion: "v1alpha" } });
        const live = await ai.live.connect({
          model: creds.model,
          config: {
            responseModalities: [Modality.AUDIO],
            inputAudioTranscription: {},
            outputAudioTranscription: {},
          },
          callbacks: {
            onopen: () => setStatus("live"),
            onmessage: (msg: LiveServerMessage) => {
              const sc = msg.serverContent;
              if (!sc) return;
              if (sc.interrupted) {
                clearPlayback();
                finalizePendingUtterance();
              }
              appendTranscription("CANDIDATE", sc.inputTranscription?.text);
              appendTranscription("INTERVIEWER", sc.outputTranscription?.text);
              for (const part of sc.modelTurn?.parts ?? []) {
                if (part.inlineData?.data) playPcm24k(part.inlineData.data);
              }
              if (sc.turnComplete) finalizePendingUtterance();
            },
            onerror: () => {
              setError("Voice connection encountered an error.");
              setStatus("error");
            },
            onclose: () => {
              finalizePendingUtterance();
              setStatus((cur) => (cur === "error" ? cur : "idle"));
            },
          },
        });
        liveRef.current = live;

        processor.onaudioprocess = (ev) => {
          if (mutedRef.current || !liveRef.current) return;
          const samples = ev.inputBuffer.getChannelData(0);
          liveRef.current.sendRealtimeInput({
            audio: { data: downsampleTo16kPcmBase64(samples, ctx.sampleRate), mimeType: "audio/pcm;rate=16000" },
          });
        };

        const freq = new Uint8Array(analyser.frequencyBinCount);
        const tickWave = () => {
          analyser.getByteFrequencyData(freq);
          const step = Math.max(1, Math.floor(freq.length / WAVEFORM_BARS));
          setWaveform(
            Array.from({ length: WAVEFORM_BARS }, (_, i) => {
              const val = (freq[i * step] ?? 0) / 255;
              return mutedRef.current ? 0.1 : Math.max(0.12, Math.min(1, val * 1.25));
            }),
          );
          rafRef.current = requestAnimationFrame(tickWave);
        };
        rafRef.current = requestAnimationFrame(tickWave);

        clockRef.current = setInterval(() => {
          elapsedRef.current += 1;
          setElapsedSec(elapsedRef.current);
        }, 1000);

        heartbeatRef.current = setInterval(() => {
          if (wsRef.current?.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({ type: "session.heartbeat", elapsedSeconds: elapsedRef.current }));
          }
        }, 15_000);
      } catch (err) {
        disconnect();
        setStatus("error");
        setError(err instanceof Error ? err.message : "Could not start microphone or voice session.");
      }
    },
    [appendTranscription, clearPlayback, disconnect, finalizePendingUtterance, interviewId, playPcm24k, sendTurnOverWs],
  );

  const toggleMute = useCallback(() => {
    mutedRef.current = !mutedRef.current;
    setIsMuted(mutedRef.current);
  }, []);

  return { status, error, isMuted, elapsedSec, timeWarningSec, waveform, turns, connect, disconnect, toggleMute };
}
