"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useIdleTimer, type EventsType } from "react-idle-timer";
import { useAuthStore } from "@/stores/auth-store";

const DEFAULT_IDLE_TIMEOUT_MS = 20 * 60_000; // 20 minutes
const DEFAULT_COUNTDOWN_SECONDS = 120; // 2 minutes

function parsePositiveInt(
  value: string | undefined,
  fallback: number,
): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}


const IDLE_TIMEOUT_MS = parsePositiveInt(
  process.env.NEXT_PUBLIC_IDLE_TIMEOUT_MS,
  DEFAULT_IDLE_TIMEOUT_MS,
);

const COUNTDOWN_SECONDS = parsePositiveInt(
  process.env.NEXT_PUBLIC_IDLE_WARNING_SECONDS,
  DEFAULT_COUNTDOWN_SECONDS,
);

const WARNING_DELAY_MS = Math.max(
  IDLE_TIMEOUT_MS - COUNTDOWN_SECONDS * 1_000,
  0,
);

const IDLE_EVENTS: EventsType[] = [
  "mousemove",
  "keydown",
  "wheel",
  "DOMMouseScroll",
  "mousewheel",
  "mousedown",
  "touchstart",
  "touchmove",
  "MSPointerDown",
  "MSPointerMove",
  "visibilitychange",
];

export function useIdleWarning() {
  const router = useRouter();
  const logout = useAuthStore((state) => state.logout);
  const [isWarningOpen, setIsWarningOpen] = useState(false);
  const [countdown, setCountdown] = useState(COUNTDOWN_SECONDS);
  const warningTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const countdownTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const clearWarningTimers = useCallback(() => {
    if (warningTimerRef.current) {
      clearTimeout(warningTimerRef.current);
      warningTimerRef.current = null;
    }
    if (countdownTimerRef.current) {
      clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
  }, []);

  const closeWarning = useCallback(() => {
    setIsWarningOpen(false);
    setCountdown(COUNTDOWN_SECONDS);
    clearWarningTimers();
  }, [clearWarningTimers]);

  const startCountdown = useCallback(() => {
    setCountdown(COUNTDOWN_SECONDS);

    if (countdownTimerRef.current) {
      clearInterval(countdownTimerRef.current);
    }

    countdownTimerRef.current = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearWarningTimers();
          return 0;
        }
        return prev - 1;
      });
    }, 1_000);
  }, [clearWarningTimers]);

  const startWarningTimer = useCallback(() => {
    closeWarning();

    warningTimerRef.current = setTimeout(() => {
      setIsWarningOpen(true);
      startCountdown();
    }, WARNING_DELAY_MS);
  }, [closeWarning, startCountdown]);

  const handleAutoLogout = useCallback(async () => {
    closeWarning();
    clearWarningTimers();
    await logout();
    router.push("/auth/sign-in");
  }, [clearWarningTimers, closeWarning, logout, router]);

  const handleContinue = useCallback(() => {
    closeWarning();
    startWarningTimer();
  }, [closeWarning, startWarningTimer]);

  const handleActivity = useCallback(() => {
    if (isWarningOpen) {
      closeWarning();
    }
    startWarningTimer();
  }, [closeWarning, isWarningOpen, startWarningTimer]);

  const idleTimer = useIdleTimer({
    timeout: IDLE_TIMEOUT_MS,
    events: IDLE_EVENTS,
    onIdle: handleAutoLogout,
    onActive: handleActivity,
    onAction: handleActivity,
    debounce: 500,
  });

  const idleTimerRef = useRef(idleTimer);
  idleTimerRef.current = idleTimer;

  useEffect(() => {
    startWarningTimer();

    return () => {
      clearWarningTimers();
      if (idleTimerRef.current.reset) {
        idleTimerRef.current.reset();
      }
    };
    // Intentionally excludes `idleTimer`: react-idle-timer returns a new
    // object every render, and depending on it here would reset the
    // warning timer on every re-render instead of only on mount/activity.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clearWarningTimers, startWarningTimer]);

  const formattedCountdown = `${Math.floor(countdown / 60)}:${String(
    countdown % 60,
  ).padStart(2, "0")}`;

  return {
    isWarningOpen,
    formattedCountdown,
    handleContinue,
    handleAutoLogout,
  };
}
