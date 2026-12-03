import { z } from "zod";

export const INGREDIENT_CATEGORIES = [
  "Produce",
  "Meat & Seafood",
  "Dairy & Eggs",
  "Bakery",
  "Pantry",
  "Spices & Seasonings",
  "Frozen",
  "Beverages",
  "Other",
] as const;

export type IngredientCategory = (typeof INGREDIENT_CATEGORIES)[number];

/* -------------------------------------------------------------------------- */
/* App-side validation schemas (with size limits).                            */
/* Used to validate request bodies and anything read back from storage.       */
/* -------------------------------------------------------------------------- */

export const IngredientSchema = z.object({
  id: z.string().min(1).max(64),
  amount: z.string().max(40),
  unit: z.string().max(40),
  item: z.string().min(1).max(200),
  category: z.enum(INGREDIENT_CATEGORIES),
  notes: z.string().max(300),
  in_pantry: z.boolean(),
});

export const RecipeDataSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().max(2000),
  prep_time: z.string().max(50),
  cook_time: z.string().max(50),
  servings: z.number().int().min(1).max(500).nullable(),
  ingredients: z.array(IngredientSchema).max(150),
  instructions: z.array(z.string().min(1).max(2000)).max(100),
  source_url: z.string().max(2048),
});

export type Ingredient = z.infer<typeof IngredientSchema>;
export type RecipeData = z.infer<typeof RecipeDataSchema>;

/** A row of the `recipes` table. */
export type RecipeRow = RecipeData & {
  id: string;
  user_id: string;
  is_public: boolean;
  author_name: string;
  forked_from: string | null;
  created_at: string;
  updated_at: string;
};

/* -------------------------------------------------------------------------- */
/* LLM structured-output schemas.                                             */
/* Kept free of length constraints so they translate cleanly to JSON Schema   */
/* for structured outputs; results are re-validated with the schemas above.   */
/* -------------------------------------------------------------------------- */

const AIParsedIngredientSchema = z.object({
  amount: z
    .string()
    .describe('Quantity as written, e.g. "1 1/2", "200", "2-3". Empty string if none.'),
  unit: z
    .string()
    .describe('Unit such as "cup", "tbsp", "g", "clove". Empty string for countable items.'),
  item: z.string().describe('Ingredient name only, e.g. "yellow onion".'),
  category: z.enum(INGREDIENT_CATEGORIES).describe("Grocery store aisle."),
  notes: z
    .string()
    .describe('Preparation or extra notes, e.g. "finely chopped", "optional". Empty if none.'),
});

export const AIParseResultSchema = z.object({
  is_recipe: z.boolean().describe("False if the content does not contain a recipe."),
  error_reason: z
    .string()
    .describe("When is_recipe is false, a short user-facing explanation. Otherwise empty."),
  title: z.string(),
  description: z.string().describe("One or two appetizing sentences."),
  prep_time: z.string().describe('Human readable, e.g. "15 min". Empty if unknown.'),
  cook_time: z.string().describe('Human readable, e.g. "1 hr 10 min". Empty if unknown.'),
  servings: z.number().int().describe("Number of servings; best estimate if not stated."),
  ingredients: z.array(AIParsedIngredientSchema),
  instructions: z.array(z.string()).describe("Ordered steps without numbering prefixes."),
});

const AIEditedIngredientSchema = AIParsedIngredientSchema.extend({
  id: z
    .string()
    .describe("Keep the original id for kept or adjusted ingredients. Empty string for new ones."),
  in_pantry: z.boolean(),
});

export const AIEditResultSchema = z.object({
  reply: z.string().describe("Conversational answer to the user, plain text."),
  has_changes: z
    .boolean()
    .describe("True only if updated_recipe differs from the current recipe."),
  change_summary: z.array(z.string()).describe("Short bullet points describing each change."),
  updated_recipe: z.object({
    title: z.string(),
    description: z.string(),
    prep_time: z.string(),
    cook_time: z.string(),
    servings: z.number().int(),
    ingredients: z.array(AIEditedIngredientSchema),
    instructions: z.array(z.string()),
  }),
});

export type AIParseResult = z.infer<typeof AIParseResultSchema>;
export type AIEditResult = z.infer<typeof AIEditResultSchema>;

/* -------------------------------------------------------------------------- */
/* API contracts                                                              */
/* -------------------------------------------------------------------------- */

export const ParseRecipeRequestSchema = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("url"), url: z.string().trim().min(1).max(2048) }),
  z.object({
    mode: z.literal("text"),
    text: z
      .string()
      .trim()
      .min(40, "Please paste the full recipe (at least a few lines).")
      .max(50_000, "That text is too long. Paste just the recipe (under 50,000 characters)."),
  }),
]);

export type ParseRecipeResponse = {
  recipe: RecipeData;
  extraction: "json-ld" | "html" | "text";
};

export const ChatTurnSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().max(4000),
});

export const AIEditRequestSchema = z.object({
  recipe: RecipeDataSchema,
  message: z.string().trim().min(1).max(1000),
  history: z.array(ChatTurnSchema).max(20).default([]),
});

export type ChatTurn = z.infer<typeof ChatTurnSchema>;

export type AIEditResponse = {
  reply: string;
  hasChanges: boolean;
  changeSummary: string[];
  updatedRecipe: RecipeData;
};

export type ApiError = { error: string };
