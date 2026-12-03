"use client";

import { ErrorState } from "@/components/error-state";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <ErrorState
      message={
        process.env.NODE_ENV === "development"
          ? error.message
          : "We couldn't load this page. Check your connection and try again."
      }
      action={
        <button
          type="button"
          onClick={reset}
          className="min-h-12 rounded-xl bg-white px-5 text-base font-semibold text-stone-900 ring-1 ring-stone-300 hover:bg-stone-50"
        >
          Try again
        </button>
      }
    />
  );
}
