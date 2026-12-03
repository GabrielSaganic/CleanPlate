import { SearchX } from "lucide-react";
import Link from "next/link";
import { EmptyState } from "@/components/error-state";

export default function RecipeNotFound() {
  return (
    <EmptyState
      icon={<SearchX className="size-7" aria-hidden />}
      title="Recipe not found"
      message="It may have been deleted, or its owner made it private. If it's yours, make sure you're signed in."
      action={
        <Link
          href="/explore"
          className="inline-flex min-h-12 items-center rounded-xl bg-emerald-700 px-5 text-base font-bold text-white hover:bg-emerald-800"
        >
          Browse Explore
        </Link>
      }
    />
  );
}
