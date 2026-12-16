import type { AuthSession } from "@axentra/contracts";

const BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL;

export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

// The access token lives only in memory (spec section 5.1); the refresh token is an HTTP-only cookie
let accessToken: string | null = null;
export const setAccessToken = (token: string | null) => {
  accessToken = token;
};

type Envelope<T> = { data?: T; message?: string; meta?: { page: number; limit: number; total: number } };

const send = (path: string, init: RequestInit) =>
  fetch(`${BASE_URL}${path}`, {
    ...init,
    credentials: "include",
    headers: {
      ...(init.body !== undefined && { "Content-Type": "application/json" }),
      ...(accessToken && { Authorization: `Bearer ${accessToken}` }),
      ...init.headers,
    },
  });

const parse = async <T>(res: Response): Promise<Envelope<T>> => {
  if (res.status === 204) return {};
  const body = (await res.json().catch(() => ({}))) as Envelope<T>;
  if (!res.ok) throw new ApiError(body.message ?? `Request failed (${res.status})`, res.status);
  return body;
};

// One refresh at a time: a second call with the same cookie would be rejected as reuse and sign the user out
let refreshing: Promise<AuthSession | null> | null = null;
export const refreshSession = () =>
  (refreshing ??= send("/auth/refresh", { method: "POST" })
    .then(async (res) => (res.ok ? ((await parse<AuthSession>(res)).data ?? null) : null))
    .catch(() => null)
    .then((session) => {
      setAccessToken(session?.accessToken ?? null);
      return session;
    })
    .finally(() => {
      refreshing = null;
    }));

type Options = { method?: string; body?: unknown; headers?: Record<string, string> };

// Returns the whole envelope so paginated lists can read `meta`
export const apiRequest = async <T>(path: string, { body, ...init }: Options = {}): Promise<Envelope<T>> => {
  const req = { ...init, body: body === undefined ? undefined : JSON.stringify(body) };
  let res = await send(path, req);
  // An expired access token gets one silent refresh and retry
  if (res.status === 401 && accessToken && !path.startsWith("/auth/") && (await refreshSession())) {
    res = await send(path, req);
  }
  return parse<T>(res);
};

export const api = async <T>(path: string, options?: Options): Promise<T> =>
  (await apiRequest<T>(path, options)).data as T;
