"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { User, Session } from "@supabase/supabase-js";
import { getSupabase } from "@/lib/supabase";
import { clearUserLocalData, readString, writeString, STORAGE_KEYS } from "@/lib/storage";

export interface UseAuthReturn {
  user: User | null;
  session: Session | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<UseAuthReturn | null>(null);

function isolateAccountStorage(nextUserId: string | null) {
  if (!nextUserId) return;
  const previousUserId = readString(STORAGE_KEYS.lastUserId);
  if (previousUserId && previousUserId !== nextUserId) {
    clearUserLocalData();
  }
  writeString(STORAGE_KEYS.lastUserId, nextUserId);
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const supabase = getSupabase();
    let mounted = true;

    async function initAuth() {
      try {
        const [{ data: sessionData }, { data: userData }] = await Promise.all([
          supabase.auth.getSession(),
          supabase.auth.getUser(),
        ]);
        if (!mounted) return;
        const resolvedUser = userData.user ?? null;
        if (resolvedUser) {
          isolateAccountStorage(resolvedUser.id);
        }
        setSession(resolvedUser ? sessionData.session : null);
        setUser(resolvedUser);
        setIsLoading(false);
      } catch {
        if (mounted) setIsLoading(false);
      }
    }

    initAuth();

    const { data: authListener } = supabase.auth.onAuthStateChange((event, newSession) => {
      if (!mounted) return;
      if (event === "SIGNED_OUT") {
        clearUserLocalData();
      } else if (newSession?.user) {
        isolateAccountStorage(newSession.user.id);
      }
      setSession(newSession);
      setUser(newSession?.user ?? null);
      setIsLoading(false);
    });

    return () => {
      mounted = false;
      authListener?.subscription?.unsubscribe();
    };
  }, []);

  const signOut = useCallback(async () => {
    clearUserLocalData();
    await getSupabase().auth.signOut();
    setUser(null);
    setSession(null);
  }, []);

  const value = useMemo<UseAuthReturn>(
    () => ({
      user,
      session,
      isLoading,
      isAuthenticated: !!user,
      signOut,
    }),
    [user, session, isLoading, signOut]
  );

  return React.createElement(AuthContext.Provider, { value }, children);
}

export function useAuth(): UseAuthReturn {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
