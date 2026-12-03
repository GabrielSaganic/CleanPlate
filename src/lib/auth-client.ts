"use client";

import { createClient } from "./supabase/client";

/**
 * Starts Google sign-in. The callback URL is built from the current origin,
 * so the same code works on localhost:3000 and every *.vercel.app deployment.
 */
export async function signInWithGoogle(nextPath?: string): Promise<string | null> {
  const supabase = createClient();
  const next = nextPath ?? `${window.location.pathname}${window.location.search}`;
  const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;
  const { error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo },
  });
  return error ? error.message : null;
}

export async function signOut(): Promise<void> {
  await createClient().auth.signOut();
}
