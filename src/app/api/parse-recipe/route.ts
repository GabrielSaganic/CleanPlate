import { NextResponse } from "next/server";
import { AIError, parseRecipeWithAI } from "@/lib/ai";
import {
  type ApiError,
  ParseRecipeRequestSchema,
  type ParseRecipeResponse,
} from "@/lib/recipe-schema";
import { ScrapeError, scrapeRecipeUrl } from "@/lib/scrape";

// Fetching a page and running the LLM can take a while on Vercel.
export const maxDuration = 60;

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json<ApiError>({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = ParseRecipeRequestSchema.safeParse(body);
  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message ?? "Invalid request.";
    return NextResponse.json<ApiError>({ error: message }, { status: 400 });
  }

  try {
    if (parsed.data.mode === "url") {
      const scraped = await scrapeRecipeUrl(parsed.data.url);
      const recipe = await parseRecipeWithAI(scraped.content, scraped.kind);
      return NextResponse.json<ParseRecipeResponse>({
        recipe: { ...recipe, source_url: scraped.sourceUrl },
        extraction: scraped.kind,
      });
    }

    const recipe = await parseRecipeWithAI(parsed.data.text, "text");
    return NextResponse.json<ParseRecipeResponse>({
      recipe: { ...recipe, source_url: "" },
      extraction: "text",
    });
  } catch (error) {
    if (error instanceof ScrapeError || error instanceof AIError) {
      return NextResponse.json<ApiError>({ error: error.message }, { status: error.status });
    }
    console.error("parse-recipe failed", error);
    return NextResponse.json<ApiError>(
      { error: "Something went wrong while reading that recipe. Please try again." },
      { status: 500 },
    );
  }
}
