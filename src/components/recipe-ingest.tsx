"use client";

import { ClipboardPaste, FileText, Link2, Loader2, Sparkles } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { cx } from "@/lib/cx";
import {
  type ApiError,
  type ParseRecipeResponse,
  type RecipeData,
  RecipeDataSchema,
} from "@/lib/recipe-schema";
import { ErrorState } from "./error-state";
import { RecipeView } from "./recipe/recipe-view";
import { RecipeDetailSkeleton } from "./skeletons";

type InputMode = "url" | "text";

const DRAFT_KEY = "cleanplate:draft";

const PROGRESS_MESSAGES = [
  "Fetching the recipe…",
  "Reading ingredients…",
  "Sorting your shopping list by aisle…",
  "Tidying up the steps…",
  "Almost there…",
];

function loadDraft(): RecipeData | null {
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed = RecipeDataSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/**
 * Home-page ingestion: paste a URL or raw text, preview the parsed recipe.
 * The preview is kept in localStorage so it survives the Google sign-in redirect.
 */
export function RecipeIngest() {
  const [mode, setMode] = useState<InputMode>("url");
  const [url, setUrl] = useState("");
  const [text, setText] = useState("");
  const [pending, setPending] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<{ recipe: RecipeData; key: string } | null>(null);

  useEffect(() => {
    const saved = loadDraft();
    // Restoring from localStorage can only happen after hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (saved) setDraft({ recipe: saved, key: crypto.randomUUID() });
  }, []);

  useEffect(() => {
    if (!pending) return;
    const timer = setInterval(() => setProgress((p) => Math.min(p + 1, PROGRESS_MESSAGES.length - 1)), 4000);
    return () => clearInterval(timer);
  }, [pending]);

  const persistDraft = useCallback((recipe: RecipeData) => {
    try {
      window.localStorage.setItem(DRAFT_KEY, JSON.stringify(recipe));
    } catch {
      // Storage full or disabled (private mode): the preview still works in memory.
    }
  }, []);

  const discardDraft = useCallback(() => {
    window.localStorage.removeItem(DRAFT_KEY);
    setDraft(null);
    setUrl("");
    setText("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  async function submit() {
    setError(null);
    const value = mode === "url" ? url.trim() : text.trim();
    if (!value) {
      setError(mode === "url" ? "Paste a recipe link first." : "Paste the recipe text first.");
      return;
    }

    setPending(true);
    setProgress(0);
    try {
      const response = await fetch("/api/parse-recipe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(mode === "url" ? { mode, url: value } : { mode, text: value }),
      });
      const data = (await response.json().catch(() => null)) as ParseRecipeResponse | ApiError | null;
      if (!response.ok || !data || "error" in data) {
        throw new Error(
          data && "error" in data
            ? data.error
            : response.status === 504
              ? "That took too long. Try again, or paste the recipe text instead."
              : "Something went wrong. Please try again.",
        );
      }
      persistDraft(data.recipe);
      setDraft({ recipe: data.recipe, key: crypto.randomUUID() });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setPending(false);
    }
  }

  async function pasteFromClipboard() {
    try {
      const clip = await navigator.clipboard.readText();
      if (mode === "url") setUrl(clip.trim());
      else setText(clip);
    } catch {
      setError("Your browser blocked clipboard access. Long-press the field and choose Paste.");
    }
  }

  if (draft && !pending) {
    return (
      <RecipeView
        key={draft.key}
        initialRecipe={draft.recipe}
        mode="draft"
        onDraftChange={persistDraft}
        onDiscardDraft={discardDraft}
      />
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-4 rounded-3xl border border-stone-200 bg-white p-4 shadow-sm md:p-6">
        <div role="tablist" aria-label="Recipe source" className="grid grid-cols-2 gap-1 rounded-2xl bg-stone-100 p-1">
          <ModeTab active={mode === "url"} onClick={() => setMode("url")} icon={<Link2 className="size-5" aria-hidden />}>
            Paste Link
          </ModeTab>
          <ModeTab active={mode === "text"} onClick={() => setMode("text")} icon={<FileText className="size-5" aria-hidden />}>
            Paste Raw Text
          </ModeTab>
        </div>

        <form
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          {mode === "url" ? (
            <>
              <label htmlFor="recipe-url" className="text-lg font-bold">
                Recipe link
              </label>
              <div className="flex gap-2">
                <input
                  id="recipe-url"
                  type="url"
                  inputMode="url"
                  autoComplete="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  enterKeyHint="go"
                  value={url}
                  onChange={(event) => setUrl(event.target.value)}
                  placeholder="https://example.com/best-lasagna"
                  disabled={pending}
                  className="min-h-14 w-full min-w-0 flex-1 rounded-2xl border-2 border-stone-300 bg-white px-4 text-base placeholder:text-stone-400 focus:border-emerald-600 focus:outline-none focus:ring-4 focus:ring-emerald-600/20 disabled:bg-stone-50"
                />
                <button
                  type="button"
                  onClick={() => void pasteFromClipboard()}
                  disabled={pending}
                  className="grid min-h-14 w-14 shrink-0 place-items-center rounded-2xl border-2 border-stone-300 text-stone-700 hover:bg-stone-50"
                >
                  <ClipboardPaste className="size-6" aria-hidden />
                  <span className="sr-only">Paste from clipboard</span>
                </button>
              </div>
            </>
          ) : (
            <>
              <label htmlFor="recipe-text" className="text-lg font-bold">
                Recipe text
              </label>
              <textarea
                id="recipe-text"
                value={text}
                onChange={(event) => setText(event.target.value)}
                rows={9}
                maxLength={50_000}
                placeholder={"Paste the ingredients and steps here, e.g.\n\nGarlic Butter Pasta\n200 g spaghetti\n3 cloves garlic…"}
                disabled={pending}
                className="min-h-48 w-full rounded-2xl border-2 border-stone-300 bg-white px-4 py-3 text-base leading-relaxed placeholder:text-stone-400 focus:border-emerald-600 focus:outline-none focus:ring-4 focus:ring-emerald-600/20 disabled:bg-stone-50"
              />
            </>
          )}

          <button
            type="submit"
            disabled={pending}
            className="inline-flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-emerald-700 px-6 text-lg font-bold text-white shadow-sm transition hover:bg-emerald-800 active:scale-[0.98] disabled:opacity-70"
          >
            {pending ? <Loader2 className="size-6 animate-spin" aria-hidden /> : <Sparkles className="size-6" aria-hidden />}
            {pending ? PROGRESS_MESSAGES[progress] : "Get Clean Recipe"}
          </button>
          <p className="text-base text-stone-500">
            Works with most recipe sites. If a site blocks us, copy its text and use “Paste Raw Text”.
          </p>
        </form>
      </section>

      {error && !pending && (
        <ErrorState
          title="We couldn't read that recipe"
          message={error}
          action={
            mode === "url" ? (
              <button
                type="button"
                onClick={() => {
                  setMode("text");
                  setError(null);
                }}
                className="min-h-12 rounded-xl bg-white px-4 text-base font-semibold text-stone-900 ring-1 ring-stone-300 hover:bg-stone-50"
              >
                Paste the text instead
              </button>
            ) : undefined
          }
        />
      )}

      {pending && (
        <div aria-live="polite">
          <p className="sr-only">{PROGRESS_MESSAGES[progress]}</p>
          <RecipeDetailSkeleton />
        </div>
      )}
    </div>
  );
}

function ModeTab({
  active,
  onClick,
  icon,
  children,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={cx(
        "flex min-h-12 items-center justify-center gap-2 rounded-xl px-2 text-base font-bold transition",
        active ? "bg-white text-stone-900 shadow" : "text-stone-600 hover:text-stone-900",
      )}
    >
      {icon}
      {children}
    </button>
  );
}
