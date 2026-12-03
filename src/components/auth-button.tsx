"use client";

import { Loader2, LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useUser } from "@/hooks/use-user";
import { signInWithGoogle, signOut } from "@/lib/auth-client";
import { cx } from "@/lib/cx";
import { displayNameFromUser } from "@/lib/format";
import { GoogleIcon } from "./google-icon";

export function SignInButton({
  label = "Sign in with Google",
  nextPath,
  className,
}: {
  label?: string;
  nextPath?: string;
  className?: string;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        disabled={pending}
        onClick={async () => {
          setPending(true);
          setError(null);
          const message = await signInWithGoogle(nextPath);
          if (message) {
            setError(message);
            setPending(false);
          }
        }}
        className={cx(
          "inline-flex min-h-12 items-center justify-center gap-2.5 rounded-xl border border-stone-300 bg-white px-4 text-base font-semibold text-stone-900 shadow-sm transition hover:bg-stone-50 active:scale-[0.98] disabled:opacity-60",
          className,
        )}
      >
        {pending ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <GoogleIcon className="size-5" />}
        {label}
      </button>
      {error && (
        <p role="alert" className="text-base text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

export function AuthButton() {
  const { user, loading } = useUser();
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  if (loading) {
    return <div className="h-12 w-28 animate-pulse rounded-xl bg-stone-100" aria-hidden />;
  }

  if (!user) {
    return <SignInButton label="Sign in" className="px-3" />;
  }

  const name = displayNameFromUser(user);
  const initial = name.charAt(0).toUpperCase();

  return (
    <div className="flex items-center gap-2">
      <span
        className="grid size-10 place-items-center rounded-full bg-emerald-100 text-base font-bold text-emerald-800"
        title={name}
        aria-label={`Signed in as ${name}`}
      >
        {initial}
      </span>
      <button
        type="button"
        disabled={signingOut}
        onClick={async () => {
          setSigningOut(true);
          await signOut();
          setSigningOut(false);
          router.refresh();
        }}
        className="inline-flex min-h-12 items-center gap-2 rounded-xl px-3 text-base font-semibold text-stone-700 hover:bg-stone-100 disabled:opacity-60"
      >
        <LogOut className="size-5" aria-hidden />
        <span className="hidden sm:inline">Sign out</span>
        <span className="sr-only sm:hidden">Sign out</span>
      </button>
    </div>
  );
}
