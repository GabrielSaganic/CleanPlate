import { SearchX } from "lucide-react";
import Link from "next/link";
import { EmptyState } from "@/components/error-state";

export default function NotFound() {
  return (
    <EmptyState
      icon={<SearchX className="size-7" aria-hidden />}
      title="Page not found"
      message="That page doesn't exist."
      action={
        <Link
          href="/"
          className="inline-flex min-h-12 items-center rounded-xl bg-emerald-700 px-5 text-base font-bold text-white hover:bg-emerald-800"
        >
          Go home
        </Link>
      }
    />
  );
}
