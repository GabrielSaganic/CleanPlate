"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type WakeLockStatus = "unsupported" | "off" | "on" | "error";

/**
 * Keeps the screen on while cooking using the Screen Wake Lock API.
 * The browser releases the lock when the tab is hidden, so it is re-acquired
 * automatically when the user comes back to the page.
 */
export function useWakeLock() {
  const [status, setStatus] = useState<WakeLockStatus>("off");
  const sentinelRef = useRef<WakeLockSentinel | null>(null);
  const wantedRef = useRef(false);

  const acquire = useCallback(async () => {
    if (typeof navigator === "undefined" || !("wakeLock" in navigator)) {
      setStatus("unsupported");
      return;
    }
    try {
      const sentinel = await navigator.wakeLock.request("screen");
      sentinelRef.current = sentinel;
      setStatus("on");
      sentinel.addEventListener("release", () => {
        sentinelRef.current = null;
        // Released by the browser (tab hidden, battery saver). If still wanted,
        // the visibilitychange handler below re-acquires it.
        setStatus("off");
      });
    } catch {
      setStatus("error");
      wantedRef.current = false;
    }
  }, []);

  const release = useCallback(async () => {
    wantedRef.current = false;
    const sentinel = sentinelRef.current;
    sentinelRef.current = null;
    if (sentinel && !sentinel.released) await sentinel.release();
    setStatus((current) => (current === "unsupported" ? current : "off"));
  }, []);

  const toggle = useCallback(async () => {
    if (wantedRef.current) {
      await release();
    } else {
      wantedRef.current = true;
      await acquire();
    }
  }, [acquire, release]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === "visible" && wantedRef.current && !sentinelRef.current) {
        void acquire();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      wantedRef.current = false;
      void sentinelRef.current?.release();
    };
  }, [acquire]);

  return { status, enabled: status === "on", toggle };
}
