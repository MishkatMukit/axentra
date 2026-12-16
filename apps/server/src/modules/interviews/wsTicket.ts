import { randomBytes } from "node:crypto";

const TICKET_TTL_MS = 60 * 1000;

export type WsTicketPayload = { userId: string; interviewId: string };
type StoredTicket = WsTicketPayload & { expiresAt: number };

const tickets = new Map<string, StoredTicket>();

const pruneExpiredTickets = (now: number) => {
  for (const [k, v] of tickets) {
    if (v.expiresAt <= now) tickets.delete(k);
  }
};

export const clearWsTickets = () => tickets.clear();

/** Mints a 60-second single-use opaque ticket for /ws/interviews/:id (never transmit JWTs in WS query strings). */
export const mintWsTicket = async (userId: string, interviewId: string): Promise<{ wsTicket: string; wsTicketExpiresAt: string }> => {
  const now = Date.now();
  if (tickets.size > 1000) pruneExpiredTickets(now);
  const wsTicket = randomBytes(24).toString("base64url");
  const expiresAtMs = now + TICKET_TTL_MS;
  tickets.set(wsTicket, { userId, interviewId, expiresAt: expiresAtMs });
  return { wsTicket, wsTicketExpiresAt: new Date(expiresAtMs).toISOString() };
};

/** Atomically consumes a WS ticket once. Rejects missing, expired, or mismatched tickets. */
export const consumeWsTicket = async (ticket: string, interviewId: string): Promise<WsTicketPayload | null> => {
  if (!ticket) return null;
  const stored = tickets.get(ticket);
  tickets.delete(ticket);
  if (!stored || stored.expiresAt <= Date.now() || stored.interviewId !== interviewId) return null;
  return { userId: stored.userId, interviewId: stored.interviewId };
};
