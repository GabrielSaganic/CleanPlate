import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { safeNextPath } from "../safe-next";

/**
 * Supabase redirects here after Google sign-in with a one-time `code`.
 * Works on localhost:3000, Vercel preview (*.vercel.app) and production,
 * because the redirect target is always derived from the incoming request.
 */
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = safeNextPath(searchParams.get("next"));

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      // Behind Vercel's proxy, the public host is in x-forwarded-host.
      const forwardedHost = request.headers.get("x-forwarded-host");
      const isLocal = process.env.NODE_ENV === "development";
      if (isLocal || !forwardedHost) {
        return NextResponse.redirect(`${origin}${next}`);
      }
      return NextResponse.redirect(`https://${forwardedHost}${next}`);
    }
    console.error("OAuth code exchange failed", error.message);
  }

  const description = searchParams.get("error_description");
  const errorUrl = new URL("/auth/error", origin);
  if (description) errorUrl.searchParams.set("message", description.slice(0, 200));
  return NextResponse.redirect(errorUrl);
}
