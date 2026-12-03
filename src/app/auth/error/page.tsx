import type { Metadata } from "next";
import { Suspense } from "react";
import { SignInButton } from "@/components/auth-button";
import { ErrorState } from "@/components/error-state";

export const metadata: Metadata = { title: "Sign-in failed" };

export default function AuthErrorPage({ searchParams }: PageProps<"/auth/error">) {
  return (
    <div className="mx-auto flex max-w-lg flex-col gap-4">
      <Suspense fallback={<ErrorState title="Sign-in failed" message="We couldn't sign you in." />}>
        <AuthErrorMessage searchParams={searchParams} />
      </Suspense>
      <SignInButton label="Try again with Google" nextPath="/" />
    </div>
  );
}

async function AuthErrorMessage({ searchParams }: { searchParams: PageProps<"/auth/error">["searchParams"] }) {
  const params = await searchParams;
  const raw = Array.isArray(params.message) ? params.message[0] : params.message;
  return (
    <ErrorState
      title="Sign-in failed"
      message={raw ? `We couldn't sign you in: ${raw.slice(0, 200)}` : "We couldn't sign you in. The link may have expired."}
    />
  );
}
