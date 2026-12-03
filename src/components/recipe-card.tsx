import { Clock, Globe, Lock, Users } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import type { RecipeRow } from "@/lib/recipe-schema";

export type RecipeCardData = Pick<
  RecipeRow,
  "id" | "title" | "description" | "prep_time" | "cook_time" | "servings" | "is_public" | "author_name"
> & { ingredient_count: number };

export function RecipeCard({
  recipe,
  showVisibility = false,
  showAuthor = false,
  footer,
}: {
  recipe: RecipeCardData;
  showVisibility?: boolean;
  showAuthor?: boolean;
  footer?: ReactNode;
}) {
  const time = [recipe.prep_time && `Prep ${recipe.prep_time}`, recipe.cook_time && `Cook ${recipe.cook_time}`]
    .filter(Boolean)
    .join(" · ");

  return (
    <article className="flex flex-col rounded-2xl border border-stone-200 bg-white shadow-sm transition hover:border-emerald-300 hover:shadow">
      <Link href={`/recipe/${recipe.id}`} className="flex flex-1 flex-col gap-2 rounded-2xl p-5 active:bg-stone-50">
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-lg font-bold leading-snug text-stone-900">{recipe.title}</h3>
          {showVisibility && (
            <span
              className={
                recipe.is_public
                  ? "inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-sm font-semibold text-emerald-800"
                  : "inline-flex shrink-0 items-center gap-1 rounded-full bg-stone-100 px-2.5 py-1 text-sm font-semibold text-stone-700"
              }
            >
              {recipe.is_public ? <Globe className="size-4" aria-hidden /> : <Lock className="size-4" aria-hidden />}
              {recipe.is_public ? "Public" : "Private"}
            </span>
          )}
        </div>
        {recipe.description && <p className="line-clamp-2 text-base text-stone-600">{recipe.description}</p>}
        <div className="mt-auto flex flex-wrap gap-x-4 gap-y-1 pt-2 text-base text-stone-600">
          {time && (
            <span className="inline-flex items-center gap-1.5">
              <Clock className="size-4" aria-hidden />
              {time}
            </span>
          )}
          {recipe.servings && (
            <span className="inline-flex items-center gap-1.5">
              <Users className="size-4" aria-hidden />
              {recipe.servings} servings
            </span>
          )}
          <span>{recipe.ingredient_count} ingredients</span>
        </div>
        {showAuthor && recipe.author_name && (
          <p className="text-base text-stone-500">by {recipe.author_name}</p>
        )}
      </Link>
      {footer && <div className="border-t border-stone-100 px-3 py-2">{footer}</div>}
    </article>
  );
}
