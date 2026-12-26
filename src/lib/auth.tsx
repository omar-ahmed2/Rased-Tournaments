import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { apiGet, apiPost, ApiError, type ApiUser } from "./api";

type AuthState = {
  user: ApiUser | null;
  loading: boolean;
  signIn: (identifier: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<ApiUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const data = await apiGet<{ user: ApiUser | null }>("/api/auth/me");
      setUser(data.user);
    } catch {
      setUser(null);
    }
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      await refresh();
      if (alive) setLoading(false);
    })();
    return () => {
      alive = false;
    };
  }, [refresh]);

  const signIn = useCallback(async (identifier: string, password: string) => {
    const data = await apiPost<{ user: ApiUser }>("/api/auth/login", { identifier, password });
    setUser(data.user);
  }, []);

  const signOut = useCallback(async () => {
    try {
      await apiPost("/api/auth/logout", {});
    } catch {
      // ignore
    }
    setUser(null);
  }, []);

  const value = useMemo<AuthState>(
    () => ({ user, loading, signIn, signOut, refresh }),
    [user, loading, signIn, signOut, refresh]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}

export function loginErrorMessage(e: unknown): string {
  if (e instanceof ApiError) {
    if (e.code === "invalid_credentials") return "البريد أو كلمة السر غلط. اتأكد من البيانات وحاول تاني.";
    if (e.code === "too_many_attempts") return "محاولات كتير. استنى شوية وحاول تاني.";
    if (e.code === "missing_fields") return "اكتب البريد وكلمة السر.";
    if (e.status === 401) return "البريد أو كلمة السر غلط. اتأكد من البيانات وحاول تاني.";
  }
  return "مش قادر أدخلك دلوقتي. جرب تاني.";
}
