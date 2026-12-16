import { WsClientMessageSchema, type WsServerMessage } from "@axentra/contracts";
import type { Server } from "node:http";
import { type WebSocket, WebSocketServer } from "ws";
import config from "../../config/index.js";
import { logger } from "../../config/logger.js";
import { interviewsRepository } from "./interviews.repository.js";
import { consumeWsTicket } from "./wsTicket.js";

const WS_PATH = /^\/ws\/interviews\/([^/]+)$/;

const sendJson = (ws: WebSocket, payload: WsServerMessage) => {
  if (ws.readyState === ws.OPEN) {
    ws.send(JSON.stringify(payload));
  }
};

export const attachInterviewWs = (server: Server): WebSocketServer => {
  const wss = new WebSocketServer({ noServer: true });

  server.on("upgrade", (req, socket, head) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    const match = WS_PATH.exec(url.pathname);
    if (!match) {
      socket.write("HTTP/1.1 404 Not Found\r\n\r\n");
      socket.destroy();
      return;
    }

    const origin = req.headers.origin;
    if (origin && origin !== config.cors_origin) {
      socket.write("HTTP/1.1 403 Forbidden\r\n\r\n");
      socket.destroy();
      return;
    }

    const interviewId = decodeURIComponent(match[1]!);
    const ticket = url.searchParams.get("ticket") ?? "";

    void (async () => {
      const authPayload = await consumeWsTicket(ticket, interviewId);
      if (!authPayload) {
        socket.write("HTTP/1.1 401 Unauthorized\r\n\r\n");
        socket.destroy();
        return;
      }

      const interview = await interviewsRepository.findForWs(authPayload.userId, interviewId);
      if (!interview) {
        socket.write("HTTP/1.1 404 Not Found\r\n\r\n");
        socket.destroy();
        return;
      }
      if (interview.state !== "PROVISIONED" && interview.state !== "LIVE") {
        socket.write("HTTP/1.1 409 Conflict\r\n\r\n");
        socket.destroy();
        return;
      }

      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit("connection", ws, req, { userId: authPayload.userId, interviewId, targetDurationSec: interview.targetDurationSec });
      });
    })().catch((err) => {
      logger.warn({ err: (err as Error).message }, "ws upgrade failed");
      socket.destroy();
    });
  });

  wss.on("connection", (ws: WebSocket, _req: unknown, ctx: { userId: string; interviewId: string; targetDurationSec: number }) => {
    let timeWarningSent = false;
    // Serialize per-socket DB operations so start + turn upserts stay ordered
    let queue = Promise.resolve();

    const handle = async (raw: string) => {
      let json: unknown;
      try {
        json = JSON.parse(raw);
      } catch {
        return sendJson(ws, { type: "session.error", code: "INVALID_JSON", message: "Message must be valid JSON" });
      }

      const parsed = WsClientMessageSchema.safeParse(json);
      if (!parsed.success) {
        return sendJson(ws, {
          type: "session.error",
          code: "INVALID_MESSAGE",
          message: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "),
        });
      }

      const msg = parsed.data;
      if (msg.type === "session.started") {
        const ts = Date.parse(msg.clientTimestamp);
        const startedAt = Number.isNaN(ts) ? new Date() : new Date(ts);
        const live = await interviewsRepository.markLive(ctx.userId, ctx.interviewId, startedAt);
        if (!live) {
          sendJson(ws, { type: "session.error", code: "SESSION_CLOSED", message: "Interview is no longer active" });
          ws.close(4009, "Session closed");
        }
        return;
      }

      if (msg.type === "turn.finalized") {
        const saved = await interviewsRepository.upsertTurn(ctx.userId, ctx.interviewId, msg);
        if (!saved) {
          sendJson(ws, { type: "session.error", code: "SESSION_CLOSED", message: "Interview is no longer active" });
          ws.close(4009, "Session closed");
          return;
        }
        sendJson(ws, { type: "turn.acked", sequenceNumber: msg.sequenceNumber });
        return;
      }

      const beat = await interviewsRepository.recordHeartbeat(ctx.userId, ctx.interviewId, msg.elapsedSeconds);
      if (!beat) {
        sendJson(ws, { type: "session.error", code: "SESSION_CLOSED", message: "Interview is no longer active" });
        ws.close(4009, "Session closed");
        return;
      }
      const warningThreshold = Math.floor(beat.targetDurationSec * 0.8);
      if (!timeWarningSent && beat.durationSeconds >= warningThreshold) {
        timeWarningSent = true;
        sendJson(ws, { type: "session.time_warning", remainingSeconds: Math.max(0, beat.targetDurationSec - beat.durationSeconds) });
      }
    };

    ws.on("message", (data) => {
      const text = typeof data === "string" ? data : data.toString("utf8");
      queue = queue
        .then(() => handle(text))
        .catch((err) => {
          logger.error({ err: (err as Error).message, interviewId: ctx.interviewId }, "ws message error");
          sendJson(ws, { type: "session.error", code: "INTERNAL_ERROR", message: "Could not process event" });
        });
    });
  });

  return wss;
};
