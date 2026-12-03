import "server-only";
import type { RecipeCardData } from "@/components/recipe-card";
import type { RecipeRow } from "./recipe-schema";
import { createClient } from "./supabase/server";

const CARD_COLUMNS =
  "id, title, description, prep_time, cook_time, servings, is_public, author_name, ingredients";

type CardRow = Omit<RecipeCardData, "ingredient_count"> & { ingredients: unknown };

function toCard(row: CardRow): RecipeCardData {
  const { ingredients, ...rest } = row;
  return { ...rest, ingredient_count: Array.isArray(ingredients) ? ingredients.length : 0 };
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function getPublicRecipes(search?: string): Promise<RecipeCardData[]> {
  const supabase = await createClient();
  let query = supabase
    .from("recipes")
    .select(CARD_COLUMNS)
    .eq("is_public", true)
    .order("created_at", { ascending: false })
    .limit(60);

  const term = search?.trim().slice(0, 80);
  if (term) {
    // Escape LIKE wildcards so the search is literal.
    query = query.ilike("title", `%${term.replace(/[\\%_]/g, (c) => `\\${c}`)}%`);
  }

  const { data, error } = await query;
  if (error) throw new Error(`Failed to load public recipes: ${error.message}`);
  return (data as CardRow[]).map(toCard);
}

export async function getMyRecipes(userId: string): Promise<RecipeCardData[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("recipes")
    .select(CARD_COLUMNS)
    .eq("user_id", userId)
    .order("updated_at", { ascending: false });
  if (error) throw new Error(`Failed to load your recipes: ${error.message}`);
  return (data as CardRow[]).map(toCard);
}

/** Returns the recipe if RLS lets the current visitor read it, otherwise null. */
export async function getRecipe(id: string): Promise<RecipeRow | null> {
  if (!UUID_RE.test(id)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.from("recipes").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(`Failed to load recipe: ${error.message}`);
  return (data as RecipeRow | null) ?? null;
}
