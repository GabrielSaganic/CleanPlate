import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { RecipeView } from "@/components/recipe/recipe-view";
import { RecipeDetailSkeleton } from "@/components/skeletons";
import { getRecipe } from "@/lib/data";
import { RecipeDataSchema } from "@/lib/recipe-schema";
import { getCurrentUser } from "@/lib/supabase/server";

export async function generateMetadata({ params }: PageProps<"/recipe/[id]">): Promise<Metadata> {
  const { id } = await params;
  const recipe = await getRecipe(id);
  return recipe ? { title: recipe.title, description: recipe.description } : { title: "Recipe not found" };
}

export default function RecipePage({ params }: PageProps<"/recipe/[id]">) {
  return (
    <Suspense fallback={<RecipeDetailSkeleton />}>
      <RecipeLoader params={params} />
    </Suspense>
  );
}

async function RecipeLoader({ params }: { params: PageProps<"/recipe/[id]">["params"] }) {
  const { id } = await params;
  const [recipe, user] = await Promise.all([getRecipe(id), getCurrentUser()]);
  if (!recipe) notFound();

  // Defensive: never hand malformed JSONB to the client UI.
  const data = RecipeDataSchema.safeParse({
    title: recipe.title,
    description: recipe.description,
    prep_time: recipe.prep_time,
    cook_time: recipe.cook_time,
    servings: recipe.servings,
    ingredients: recipe.ingredients,
    instructions: recipe.instructions,
    source_url: recipe.source_url,
  });
  if (!data.success) {
    throw new Error("This recipe's data is damaged and can't be displayed.");
  }

  const isOwner = user?.id === recipe.user_id;

  return (
    <RecipeView
      key={recipe.id}
      initialRecipe={data.data}
      mode={isOwner ? "owner" : "viewer"}
      recipeId={recipe.id}
      initialIsPublic={recipe.is_public}
      authorName={recipe.author_name}
    />
  );
}
