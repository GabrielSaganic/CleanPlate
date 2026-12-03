"use client";

import {
  BookmarkPlus,
  Clock,
  ExternalLink,
  Flame,
  Globe,
  Loader2,
  Lock,
  RotateCcw,
  Trash2,
  Users,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useUser } from "@/hooks/use-user";
import { cx } from "@/lib/cx";
import { displayNameFromUser } from "@/lib/format";
import type { RecipeData } from "@/lib/recipe-schema";
import { createClient } from "@/lib/supabase/client";
import { SignInButton } from "../auth-button";
import { CookModeToggle } from "./cook-mode-toggle";
import { IngredientChecklist } from "./ingredient-checklist";
import { InstructionSteps } from "./instruction-steps";
import { SousChef } from "./sous-chef";

type Mode = "draft" | "owner" | "viewer";
type SaveStatus = "idle" | "saving" | "saved" | "error";

export function RecipeView({
  initialRecipe,
  mode,
  recipeId,
  initialIsPublic = false,
  authorName,
  onDraftChange,
  onDiscardDraft,
}: {
  initialRecipe: RecipeData;
  mode: Mode;
  recipeId?: string;
  initialIsPublic?: boolean;
  authorName?: string;
  onDraftChange?: (recipe: RecipeData) => void;
  onDiscardDraft?: () => void;
}) {
  const router = useRouter();
  const { user, loading: userLoading } = useUser();
  const [recipe, setRecipe] = useState<RecipeData>(initialRecipe);
  const [currentStep, setCurrentStep] = useState<number | null>(null);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [actionError, setActionError] = useState<string | null>(null);
  const [isPublic, setIsPublic] = useState(initialIsPublic);
  const [busy, setBusy] = useState<"save" | "visibility" | "delete" | null>(null);
  const pantryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isOwner = mode === "owner" && !!recipeId;

  useEffect(() => {
    onDraftChange?.(recipe);
  }, [recipe, onDraftChange]);

  useEffect(
    () => () => {
      if (pantryTimer.current) clearTimeout(pantryTimer.current);
    },
    [],
  );

  const persist = useCallback(
    async (patch: Partial<RecipeData> & { is_public?: boolean }): Promise<boolean> => {
      if (!isOwner) return true;
      setSaveStatus("saving");
      const { error } = await createClient().from("recipes").update(patch).eq("id", recipeId);
      if (error) {
        console.error(error);
        setSaveStatus("error");
        return false;
      }
      setSaveStatus("saved");
      return true;
    },
    [isOwner, recipeId],
  );

  /** Pantry taps are batched so rapid tapping in the store sends one request. */
  function updateIngredients(next: RecipeData["ingredients"]) {
    setRecipe((current) => ({ ...current, ingredients: next }));
    if (!isOwner) return;
    setSaveStatus("saving");
    if (pantryTimer.current) clearTimeout(pantryTimer.current);
    pantryTimer.current = setTimeout(() => void persist({ ingredients: next }), 600);
  }

  function toggleIngredient(id: string) {
    updateIngredients(recipe.ingredients.map((i) => (i.id === id ? { ...i, in_pantry: !i.in_pantry } : i)));
  }

  function setAllVisible(inPantry: boolean) {
    // "I have all of these" acts on the Need-to-Buy tab, "Move all back" on Have-at-Home.
    updateIngredients(recipe.ingredients.map((i) => ({ ...i, in_pantry: inPantry })));
  }

  async function applyAiChanges(updated: RecipeData): Promise<boolean> {
    const previous = recipe;
    setRecipe(updated);
    setCurrentStep(null);
    setActionError(null);
    if (!isOwner) return true;
    if (pantryTimer.current) clearTimeout(pantryTimer.current);
    const { source_url: _ignored, ...patch } = updated;
    void _ignored;
    const ok = await persist(patch);
    if (!ok) {
      setRecipe(previous);
      setActionError("Couldn't save the changes. Check your connection and try again.");
    }
    return ok;
  }

  async function saveCopy() {
    if (!user) return;
    setBusy("save");
    setActionError(null);
    const { data, error } = await createClient()
      .from("recipes")
      .insert({
        ...recipe,
        user_id: user.id,
        author_name: displayNameFromUser(user),
        is_public: false,
        forked_from: mode === "viewer" ? recipeId : null,
      })
      .select("id")
      .single();
    if (error || !data) {
      console.error(error);
      setActionError("Couldn't save this recipe. Please try again.");
      setBusy(null);
      return;
    }
    onDiscardDraft?.();
    router.push(`/recipe/${data.id}`);
  }

  async function toggleVisibility(next: boolean) {
    if (next === isPublic) return;
    setBusy("visibility");
    setActionError(null);
    setIsPublic(next);
    const ok = await persist({ is_public: next });
    if (!ok) {
      setIsPublic(!next);
      setActionError("Couldn't change visibility. Please try again.");
    }
    setBusy(null);
  }

  async function deleteRecipe() {
    if (!recipeId || !window.confirm(`Delete “${recipe.title}”? This can't be undone.`)) return;
    setBusy("delete");
    const { error } = await createClient().from("recipes").delete().eq("id", recipeId);
    if (error) {
      console.error(error);
      setActionError("Couldn't delete this recipe. Please try again.");
      setBusy(null);
      return;
    }
    router.push("/dashboard");
    router.refresh();
  }

  const signedIn = !!user;

  const pantryHint = isOwner
    ? saveStatus === "saving"
      ? "Saving…"
      : saveStatus === "error"
        ? "Not saved, retrying on next tap"
        : saveStatus === "saved"
          ? "Saved"
          : "Saved to your cookbook"
    : mode === "draft"
      ? "Save the recipe to keep your checklist"
      : undefined;

  const applyHint = isOwner
    ? "Updates this recipe in your cookbook."
    : mode === "draft"
      ? "Updates this preview. Save it to keep the changes."
      : "Updates what you see. Save to your cookbook to keep it.";

  let hostname = "";
  try {
    hostname = recipe.source_url ? new URL(recipe.source_url).hostname.replace(/^www\./, "") : "";
  } catch {
    hostname = "";
  }

  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start lg:gap-8">
      <article className="flex min-w-0 flex-col gap-6">
        <header className="flex flex-col gap-3">
          {mode === "draft" && (
            <p className="inline-flex w-fit items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-sm font-bold text-amber-900">
              Preview, not saved yet
            </p>
          )}
          <h1 className="text-3xl font-extrabold leading-tight tracking-tight text-stone-900 md:text-4xl">
            {recipe.title}
          </h1>
          {recipe.description && <p className="text-lg leading-relaxed text-stone-700">{recipe.description}</p>}
          <div className="flex flex-wrap gap-2">
            {recipe.prep_time && (
              <MetaChip icon={<Clock className="size-5" aria-hidden />} label="Prep" value={recipe.prep_time} />
            )}
            {recipe.cook_time && (
              <MetaChip icon={<Flame className="size-5" aria-hidden />} label="Cook" value={recipe.cook_time} />
            )}
            {recipe.servings && (
              <MetaChip icon={<Users className="size-5" aria-hidden />} label="Serves" value={String(recipe.servings)} />
            )}
          </div>
          <div className="flex flex-wrap items-center gap-x-4 text-base text-stone-600">
            {mode === "viewer" && authorName && <span>Shared by {authorName}</span>}
            {hostname && (
              <a
                href={recipe.source_url}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="inline-flex min-h-12 items-center gap-1.5 font-semibold text-emerald-800 underline-offset-4 hover:underline"
              >
                Original recipe on {hostname}
                <ExternalLink className="size-4" aria-hidden />
              </a>
            )}
          </div>
        </header>

        {/* Primary actions */}
        <div className="flex flex-col gap-3 rounded-2xl border border-stone-200 bg-white p-4">
          {mode !== "owner" &&
            (userLoading ? (
              <div className="h-14 animate-pulse rounded-2xl bg-stone-100" aria-hidden />
            ) : signedIn ? (
              <button
                type="button"
                onClick={() => void saveCopy()}
                disabled={busy !== null}
                className="inline-flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-emerald-700 px-5 text-lg font-bold text-white shadow-sm hover:bg-emerald-800 active:scale-[0.98] disabled:opacity-60"
              >
                {busy === "save" ? (
                  <Loader2 className="size-6 animate-spin" aria-hidden />
                ) : (
                  <BookmarkPlus className="size-6" aria-hidden />
                )}
                Save to My Cookbook
              </button>
            ) : (
              <div className="flex flex-col gap-2">
                <p className="text-base text-stone-700">
                  Sign in to save this recipe, remember your pantry and customize it with AI.
                </p>
                <SignInButton label="Sign in with Google to save" />
              </div>
            ))}

          {mode === "draft" && onDiscardDraft && (
            <button
              type="button"
              onClick={onDiscardDraft}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-4 text-base font-semibold text-stone-700 hover:bg-stone-100"
            >
              <RotateCcw className="size-5" aria-hidden />
              Start over with another recipe
            </button>
          )}

          {isOwner && (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div role="radiogroup" aria-label="Visibility" className="grid grid-cols-2 gap-1 rounded-2xl bg-stone-200/70 p-1 sm:w-80">
                <VisibilityOption
                  active={!isPublic}
                  disabled={busy !== null}
                  onClick={() => void toggleVisibility(false)}
                  icon={<Lock className="size-5" aria-hidden />}
                  label="Private"
                />
                <VisibilityOption
                  active={isPublic}
                  disabled={busy !== null}
                  onClick={() => void toggleVisibility(true)}
                  icon={<Globe className="size-5" aria-hidden />}
                  label="Public"
                />
              </div>
              <button
                type="button"
                onClick={() => void deleteRecipe()}
                disabled={busy !== null}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-4 text-base font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
              >
                {busy === "delete" ? (
                  <Loader2 className="size-5 animate-spin" aria-hidden />
                ) : (
                  <Trash2 className="size-5" aria-hidden />
                )}
                Delete recipe
              </button>
            </div>
          )}
          {isOwner && (
            <p className="text-base text-stone-600">
              {isPublic
                ? "Public: anyone can find this recipe on Explore and save a copy."
                : "Private: only you can see this recipe."}
            </p>
          )}

          {actionError && (
            <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-base font-medium text-red-800">
              {actionError}
            </p>
          )}
        </div>

        <CookModeToggle />

        <IngredientChecklist
          title={recipe.title}
          ingredients={recipe.ingredients}
          onToggle={toggleIngredient}
          onSetAll={setAllVisible}
          saveHint={pantryHint}
        />

        <InstructionSteps steps={recipe.instructions} currentStep={currentStep} onSelect={setCurrentStep} />
      </article>

      <SousChef recipe={recipe} signedIn={signedIn} applyHint={applyHint} onApply={applyAiChanges} />
    </div>
  );
}

function MetaChip({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <span className="inline-flex min-h-10 items-center gap-2 rounded-full bg-white px-3.5 text-base text-stone-800 ring-1 ring-stone-200">
      <span className="text-emerald-700">{icon}</span>
      <span className="font-semibold">{label}</span>
      {value}
    </span>
  );
}

function VisibilityOption({
  active,
  disabled,
  onClick,
  icon,
  label,
}: {
  active: boolean;
  disabled: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      disabled={disabled}
      onClick={onClick}
      className={cx(
        "flex min-h-12 items-center justify-center gap-2 rounded-xl text-base font-bold transition disabled:cursor-wait",
        active ? "bg-white text-stone-900 shadow" : "text-stone-600 hover:text-stone-900",
      )}
    >
      {icon}
      {label}
    </button>
  );
}
