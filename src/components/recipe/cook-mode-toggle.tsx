"use client";

import { Sun, SunDim } from "lucide-react";
import { useWakeLock } from "@/hooks/use-wake-lock";
import { cx } from "@/lib/cx";

export function CookModeToggle() {
  const { status, enabled, toggle } = useWakeLock();

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        role="switch"
        aria-checked={enabled}
        onClick={() => void toggle()}
        className={cx(
          "flex min-h-14 w-full items-center gap-3 rounded-2xl border-2 px-4 text-left transition active:scale-[0.99]",
          enabled ? "border-amber-400 bg-amber-50" : "border-stone-200 bg-white hover:border-stone-300",
        )}
      >
        {enabled ? (
          <Sun className="size-7 shrink-0 text-amber-500" aria-hidden />
        ) : (
          <SunDim className="size-7 shrink-0 text-stone-500" aria-hidden />
        )}
        <span className="flex flex-1 flex-col">
          <span className="text-lg font-bold">Keep Screen Awake (Cook Mode)</span>
          <span className="text-base text-stone-600">
            {enabled ? "Your screen will stay on while this page is open." : "Stop your phone from locking while you cook."}
          </span>
        </span>
        <span
          className={cx(
            "relative h-8 w-14 shrink-0 rounded-full transition-colors",
            enabled ? "bg-amber-500" : "bg-stone-300",
          )}
          aria-hidden
        >
          <span
            className={cx(
              "absolute top-1 size-6 rounded-full bg-white shadow transition-all",
              enabled ? "left-7" : "left-1",
            )}
          />
        </span>
      </button>
      {status === "unsupported" && (
        <p role="status" className="rounded-xl bg-stone-100 px-4 py-3 text-base text-stone-700">
          This browser can&apos;t keep the screen awake. Temporarily extend Auto-Lock in your phone&apos;s display
          settings instead.
        </p>
      )}
      {status === "error" && (
        <p role="status" className="rounded-xl bg-red-50 px-4 py-3 text-base text-red-800">
          Couldn&apos;t keep the screen awake. Battery saver mode can block this. Try again after turning it off.
        </p>
      )}
    </div>
  );
}
