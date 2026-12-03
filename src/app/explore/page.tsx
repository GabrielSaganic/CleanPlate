import { Compass, Search } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { EmptyState } from "@/components/error-state";
import { RecipeCard } from "@/components/recipe-card";
import { RecipeGridSkeleton } from "@/components/skeletons";
import { getPublicRecipes } from "@/lib/data";

export const metadata: Metadata = { title: "Explore" };

export default function ExplorePage({ searchParams }: PageProps<"/explore">) {
  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-extrabold tracking-tight md:text-4xl">Explore</h1>
        <p className="text-lg text-stone-700">Recipes shared by the community. Save any of them to your cookbook.</p>
      </header>

      <form action="/explore" role="search" className="flex gap-2">
        <label htmlFor="explore-search" className="sr-only">
          Search recipes
        </label>
        <Suspense fallback={<SearchInput defaultValue="" />}>
          <SearchField searchParams={searchParams} />
        </Suspense>
        <button
          type="submit"
          className="grid min-h-14 w-14 shrink-0 place-items-center rounded-2xl bg-emerald-700 text-white hover:bg-emerald-800"
        >
          <Search className="size-6" aria-hidden />
          <span className="sr-only">Search</span>
        </button>
      </form>

      <Suspense fallback={<RecipeGridSkeleton count={6} />}>
        <ExploreResults searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

function readQuery(params: Record<string, string | string[] | undefined>): string {
  const q = params.q;
  return (Array.isArray(q) ? q[0] : q)?.slice(0, 80) ?? "";
}

async function SearchField({ searchParams }: { searchParams: PageProps<"/explore">["searchParams"] }) {
  return <SearchInput defaultValue={readQuery(await searchParams)} />;
}

function SearchInput({ defaultValue }: { defaultValue: string }) {
  return (
    <input
      id="explore-search"
      name="q"
      type="search"
      enterKeyHint="search"
      defaultValue={defaultValue}
      placeholder="Search by title, e.g. curry"
      className="min-h-14 w-full min-w-0 flex-1 rounded-2xl border-2 border-stone-300 bg-white px-4 text-base placeholder:text-stone-400 focus:border-emerald-600 focus:outline-none focus:ring-4 focus:ring-emerald-600/20"
    />
  );
}

async function ExploreResults({ searchParams }: { searchParams: PageProps<"/explore">["searchParams"] }) {
  const query = readQuery(await searchParams);
  const recipes = await getPublicRecipes(query);

  if (recipes.length === 0) {
    return (
      <EmptyState
        icon={<Compass className="size-7" aria-hidden />}
        title={query ? `No recipes match “${query}”` : "No public recipes yet"}
        message={
          query
            ? "Try a different word."
            : "Be the first: save a recipe and switch it to Public to share it here."
        }
        action={
          <Link
            href={query ? "/explore" : "/"}
            className="inline-flex min-h-12 items-center rounded-xl bg-emerald-700 px-5 text-base font-bold text-white hover:bg-emerald-800"
          >
            {query ? "Clear search" : "Add a recipe"}
          </Link>
        }
      />
    );
  }

  return (
    <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
      {recipes.map((recipe) => (
        <li key={recipe.id} className="flex">
          <div className="flex-1">
            <RecipeCard recipe={recipe} showAuthor />
          </div>
        </li>
      ))}
    </ul>
  );
}
