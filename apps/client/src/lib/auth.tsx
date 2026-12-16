"use client";

import type { AuthSession, AuthUser, LoginInput, RegisterInput } from "@axentra/contracts";
import { useQueryClient } from "@tanstack/react-query";
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api, refreshSession, setAccessToken } from "./api";

type AuthState =
  | { status: "loading"; user: null }
  | { status: "anonymous"; user: null }
  | { status: "authenticated"; user: AuthUser };

type AuthContextValue = AuthState & {
  signIn: (input: LoginInput) => Promise<void>;
  signUp: (input: RegisterInput) => Promise<void>;
  signOut: () => Promise<void>;
  setUser: (user: AuthUser) => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [state, setState] = useState<AuthState>({ status: "loading", user: null });

  const startSession = useCallback((session: AuthSession | null) => {
    setAccessToken(session?.accessToken ?? null);
    setState(session ? { status: "authenticated", user: session.user } : { status: "anonymous", user: null });
  }, []);

  // A hard reload loses the in-memory token; the refresh cookie restores it
  useEffect(() => {
    refreshSession().then(startSession);
  }, [startSession]);

  const signIn = useCallback(
    async (input: LoginInput) => startSession(await api<AuthSession>("/auth/login", { method: "POST", body: input })),
    [startSession],
  );

  const signUp = useCallback(
    async (input: RegisterInput) =>
      startSession(await api<AuthSession>("/auth/register", { method: "POST", body: input })),
    [startSession],
  );

  const signOut = useCallback(async () => {
    await api("/auth/logout", { method: "POST" }).catch(() => undefined);
    startSession(null);
    queryClient.clear();
  }, [startSession, queryClient]);

  // For account changes that return a fresh AuthUser (e.g. set-password)
  const setUser = useCallback((user: AuthUser) => setState({ status: "authenticated", user }), []);

  const value = useMemo(
    () => ({ ...state, signIn, signUp, signOut, setUser }),
    [state, signIn, signUp, signOut, setUser],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
};
