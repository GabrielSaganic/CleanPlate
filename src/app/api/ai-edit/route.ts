import { NextResponse } from "next/server";
import { AIError, editRecipeWithAI } from "@/lib/ai";
import { type AIEditResponse, AIEditRequestSchema, type ApiError } from "@/lib/recipe-schema";
import { getCurrentUser } from "@/lib/supabase/server";

// The Sous-Chef may rewrite the whole recipe; allow the full Vercel window.
export const maxDuration = 60;

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json<ApiError>(
      { error: "Sign in to use the AI Sous-Chef." },
      { status: 401 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json<ApiError>({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = AIEditRequestSchema.safeParse(body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const message =
      issue?.path[0] === "message" ? "Please type a shorter question (max 1,000 characters)." : "Invalid recipe data.";
    return NextResponse.json<ApiError>({ error: message }, { status: 400 });
  }

  try {
    const result = await editRecipeWithAI(parsed.data);
    return NextResponse.json<AIEditResponse>(result);
  } catch (error) {
    if (error instanceof AIError) {
      return NextResponse.json<ApiError>({ error: error.message }, { status: error.status });
    }
    console.error("ai-edit failed", error);
    return NextResponse.json<ApiError>(
      { error: "The Sous-Chef ran into a problem. Please try again." },
      { status: 500 },
    );
  }
}
