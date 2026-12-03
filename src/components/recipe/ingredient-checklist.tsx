"use client";

import { Check, ClipboardCopy, ClipboardCheck, Home, RotateCcw, ShoppingCart } from "lucide-react";
import { useState } from "react";
import { cx } from "@/lib/cx";
import { buildShoppingList, formatQuantity, groupByCategory } from "@/lib/format";
import type { Ingredient } from "@/lib/recipe-schema";

type Tab = "buy" | "have";

export function IngredientChecklist({
  title,
  ingredients,
  onToggle,
  onSetAll,
  saveHint,
}: {
  title: string;
  ingredients: Ingredient[];
  onToggle: (id: string) => void;
  onSetAll: (inPantry: boolean) => void;
  /** Short status line, e.g. "Saved" or "Sign in to remember your pantry". */
  saveHint?: string;
}) {
  const [tab, setTab] = useState<Tab>("buy");
  const [copyState, setCopyState] = useState<"idle" | "copied" | "error">("idle");

  const toBuy = ingredients.filter((i) => !i.in_pantry);
  const atHome = ingredients.filter((i) => i.in_pantry);
  const visible = tab === "buy" ? toBuy : atHome;

  async function copyList() {
    const text = buildShoppingList(title, ingredients);
    setCopyState((await copyText(text)) ? "copied" : "error");
    setTimeout(() => setCopyState("idle"), 2500);
  }

  return (
    <section aria-labelledby="ingredients-heading" className="flex flex-col gap-3">
      <div className="flex items-end justify-between gap-3">
        <h2 id="ingredients-heading" className="text-2xl font-bold">
          Ingredients
        </h2>
        {saveHint && <p className="text-base text-stone-500">{saveHint}</p>}
      </div>

      <div role="tablist" aria-label="Shopping checklist" className="grid grid-cols-2 gap-1 rounded-2xl bg-stone-200/70 p-1">
        <TabButton active={tab === "buy"} onClick={() => setTab("buy")} icon={<ShoppingCart className="size-5" aria-hidden />}>
          Need to Buy ({toBuy.length})
        </TabButton>
        <TabButton active={tab === "have"} onClick={() => setTab("have")} icon={<Home className="size-5" aria-hidden />}>
          Have at Home ({atHome.length})
        </TabButton>
      </div>

      <p className="text-base text-stone-600">
        {tab === "buy"
          ? "Tap an ingredient you already have to move it to “Have at Home”."
          : "Tap an ingredient to move it back to your shopping list."}
      </p>

      <div role="tabpanel" className="flex flex-col gap-4">
        {visible.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-stone-300 bg-white px-4 py-8 text-center text-lg text-stone-600">
            {tab === "buy" ? "🎉 You have everything. Time to cook!" : "Nothing marked as at home yet."}
          </div>
        ) : (
          groupByCategory(visible).map((group) => (
            <div key={group.category} className="flex flex-col gap-2.5">
              <h3 className="text-sm font-bold uppercase tracking-wide text-stone-500">{group.category}</h3>
              <ul className="flex flex-col gap-2.5">
                {group.items.map((ingredient) => (
                  <li key={ingredient.id}>
                    <IngredientRow ingredient={ingredient} onToggle={onToggle} />
                  </li>
                ))}
              </ul>
            </div>
          ))
        )}
      </div>

      <div className="flex flex-col gap-2.5 sm:flex-row">
        <button
          type="button"
          onClick={copyList}
          disabled={toBuy.length === 0}
          className="inline-flex min-h-14 flex-1 items-center justify-center gap-2 rounded-2xl bg-emerald-700 px-5 text-lg font-bold text-white shadow-sm transition hover:bg-emerald-800 active:scale-[0.98] disabled:bg-stone-300 disabled:text-stone-600"
        >
          {copyState === "copied" ? (
            <ClipboardCheck className="size-6" aria-hidden />
          ) : (
            <ClipboardCopy className="size-6" aria-hidden />
          )}
          {copyState === "copied" ? "Shopping List Copied" : copyState === "error" ? "Couldn't copy. Try again" : "Copy Shopping List"}
        </button>
        <button
          type="button"
          onClick={() => onSetAll(tab === "buy")}
          disabled={visible.length === 0}
          className="inline-flex min-h-14 items-center justify-center gap-2 rounded-2xl border border-stone-300 bg-white px-5 text-base font-semibold text-stone-800 hover:bg-stone-50 active:scale-[0.98] disabled:opacity-50"
        >
          {tab === "buy" ? <Check className="size-5" aria-hidden /> : <RotateCcw className="size-5" aria-hidden />}
          {tab === "buy" ? "I have all of these" : "Move all back to list"}
        </button>
      </div>
      <p aria-live="polite" className="sr-only">
        {copyState === "copied" ? "Shopping list copied to clipboard" : ""}
      </p>
    </section>
  );
}

function TabButton({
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
      <span className="truncate">{children}</span>
    </button>
  );
}

function IngredientRow({ ingredient, onToggle }: { ingredient: Ingredient; onToggle: (id: string) => void }) {
  const quantity = formatQuantity(ingredient);
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={ingredient.in_pantry}
      onClick={() => onToggle(ingredient.id)}
      className={cx(
        "flex min-h-14 w-full items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left transition active:scale-[0.99]",
        ingredient.in_pantry
          ? "border-emerald-200 bg-emerald-50"
          : "border-stone-200 bg-white hover:border-stone-300",
      )}
    >
      <span
        className={cx(
          "grid size-8 shrink-0 place-items-center rounded-full border-2 transition",
          ingredient.in_pantry ? "border-emerald-600 bg-emerald-600 text-white" : "border-stone-400 bg-white",
        )}
        aria-hidden
      >
        {ingredient.in_pantry && <Check className="size-5" strokeWidth={3} />}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={cx("text-lg leading-snug", ingredient.in_pantry ? "text-stone-600" : "text-stone-900")}>
          {quantity && <span className="font-bold">{quantity} </span>}
          {ingredient.item}
        </span>
        {ingredient.notes && <span className="text-base leading-snug text-stone-500">{ingredient.notes}</span>}
      </span>
    </button>
  );
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Fallback for browsers without the async Clipboard API (or without permission).
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  }
}
