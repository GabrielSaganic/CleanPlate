import { BookOpen, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { SignInButton } from "@/components/auth-button";
import { EmptyState } from "@/components/error-state";
import { RecipeCard } from "@/components/recipe-card";
import { RecipeGridSkeleton } from "@/components/skeletons";
import { getMyRecipes } from "@/lib/data";
import { getCurrentUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "My Recipes" };

export default function DashboardPage() {
  return (
    <div className="flex flex-col gap-6">
      <header className="flex items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="text-3xl font-extrabold tracking-tight md:text-4xl">My Recipes</h1>
          <p className="text-lg text-stone-700">Your saved and AI-customized recipes.</p>
        </div>
        <Link
          href="/"
          className="inline-flex min-h-12 shrink-0 items-center gap-2 rounded-xl bg-emerald-700 px-4 text-base font-bold text-white hover:bg-emerald-800"
        >
          <Plus className="size-5" aria-hidden />
          <span>Add</span>
        </Link>
      </header>

      <Suspense fallback={<RecipeGridSkeleton count={4} />}>
        <MyRecipes />
      </Suspense>
    </div>
  );
}

async function MyRecipes() {
  const user = await getCurrentUser();

  if (!user) {
    return (
      <EmptyState
        icon={<BookOpen className="size-7" aria-hidden />}
        title="Sign in to see your cookbook"
        message="Save recipes, remember what's in your pantry, and customize recipes with the AI Sous-Chef."
        action={<SignInButton nextPath="/dashboard" />}
      />
    );
  }

  const recipes = await getMyRecipes(user.id);

  if (recipes.length === 0) {
    return (
      <EmptyState
        icon={<BookOpen className="size-7" aria-hidden />}
        title="Your cookbook is empty"
        message="Paste a recipe link on the Home tab, or save one from Explore."
        action={
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <Link
              href="/"
              className="inline-flex min-h-12 items-center justify-center rounded-xl bg-emerald-700 px-5 text-base font-bold text-white hover:bg-emerald-800"
            >
              Add a recipe
            </Link>
            <Link
              href="/explore"
              className="inline-flex min-h-12 items-center justify-center rounded-xl px-5 text-base font-bold text-stone-800 ring-1 ring-stone-300 hover:bg-stone-50"
            >
              Browse Explore
            </Link>
          </div>
        }
      />
    );
  }

  const publicCount = recipes.filter((r) => r.is_public).length;

  return (
    <div className="flex flex-col gap-3">
      <p className="text-base text-stone-600">
        {recipes.length} {recipes.length === 1 ? "recipe" : "recipes"} · {publicCount} public
      </p>
      <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {recipes.map((recipe) => (
          <li key={recipe.id}>
            <RecipeCard recipe={recipe} showVisibility />
          </li>
        ))}
      </ul>
    </div>
  );
}
