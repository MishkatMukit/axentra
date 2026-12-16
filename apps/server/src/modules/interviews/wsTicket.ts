import httpStatus from "http-status";
import { randomBytes } from "node:crypto";
import { redis } from "../../config/redis.js";
import { AppError } from "../../shared/errors.js";

const TICKET_TTL_SECONDS = 60;
const ticketKey = (ticket: string) => `ws:ticket:${ticket}`;

export type WsTicketPayload = { userId: string; interviewId: string };

/** Mints a 60-second single-use opaque ticket for /ws/interviews/:id (never transmit JWTs in WS query strings). */
export const mintWsTicket = async (userId: string, interviewId: string): Promise<{ wsTicket: string; wsTicketExpiresAt: string }> => {
  const wsTicket = randomBytes(24).toString("base64url");
  const expiresAt = new Date(Date.now() + TICKET_TTL_SECONDS * 1000).toISOString();
  try {
    await redis.set(ticketKey(wsTicket), JSON.stringify({ userId, interviewId } satisfies WsTicketPayload), "EX", TICKET_TTL_SECONDS);
  } catch {
    throw new AppError("Voice WebSocket service is temporarily unavailable", httpStatus.SERVICE_UNAVAILABLE);
  }
  return { wsTicket, wsTicketExpiresAt: expiresAt };
};

/** Atomically consumes a WS ticket once (GETDEL). Rejects missing, expired, or mismatched tickets. */
export const consumeWsTicket = async (ticket: string, interviewId: string): Promise<WsTicketPayload | null> => {
  if (!ticket) return null;
  let raw: string | null;
  try {
    raw = await redis.getdel(ticketKey(ticket));
  } catch {
    return null;
  }
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<WsTicketPayload>;
    if (!parsed.userId || parsed.interviewId !== interviewId) return null;
    return { userId: parsed.userId, interviewId: parsed.interviewId };
  } catch {
    return null;
  }
};
