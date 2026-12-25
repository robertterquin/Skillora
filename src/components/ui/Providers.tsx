"use client";

import React, { useEffect } from "react";
import { MotionConfig } from "motion/react";
import { AuthProvider } from "@/hooks/useAuth";
import { ToastProvider } from "./Toast";

export function Providers({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch((err) => console.warn("Service worker not registered", err));
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <AuthProvider>
        <ToastProvider>{children}</ToastProvider>
      </AuthProvider>
    </MotionConfig>
  );
}
