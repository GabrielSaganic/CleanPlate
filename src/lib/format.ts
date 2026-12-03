import { INGREDIENT_CATEGORIES, type Ingredient } from "./recipe-schema";

export function formatQuantity(ingredient: Pick<Ingredient, "amount" | "unit">): string {
  return [ingredient.amount, ingredient.unit].filter(Boolean).join(" ");
}

export function formatIngredientLine(ingredient: Ingredient): string {
  const quantity = formatQuantity(ingredient);
  const base = quantity ? `${quantity} ${ingredient.item}` : ingredient.item;
  return ingredient.notes ? `${base} (${ingredient.notes})` : base;
}

/** Groups ingredients by aisle, in a fixed store-walk order. */
export function groupByCategory(ingredients: Ingredient[]): Array<{ category: string; items: Ingredient[] }> {
  return INGREDIENT_CATEGORIES.map((category) => ({
    category,
    items: ingredients.filter((ingredient) => ingredient.category === category),
  })).filter((group) => group.items.length > 0);
}

/** Plain-text shopping list that pastes cleanly into WhatsApp or Apple Notes. */
export function buildShoppingList(title: string, ingredients: Ingredient[]): string {
  const toBuy = ingredients.filter((ingredient) => !ingredient.in_pantry);
  const lines = [`🛒 Shopping list: ${title}`, ""];
  for (const group of groupByCategory(toBuy)) {
    lines.push(`*${group.category}*`);
    for (const ingredient of group.items) {
      lines.push(`• ${formatIngredientLine(ingredient)}`);
    }
    lines.push("");
  }
  return lines.join("\n").trimEnd();
}

export function formatRelativeDate(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export function displayNameFromUser(user: {
  email?: string | null;
  user_metadata?: Record<string, unknown>;
}): string {
  const meta = user.user_metadata ?? {};
  const name = (meta.full_name ?? meta.name) as string | undefined;
  if (name && typeof name === "string") return name.slice(0, 120);
  return user.email ? user.email.split("@")[0].slice(0, 120) : "Home cook";
}
