"use client";

import { Check, ChefHat, Loader2, Send, Sparkles, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useMediaQuery } from "@/hooks/use-media-query";
import { cx } from "@/lib/cx";
import type { AIEditResponse, ApiError, ChatTurn, RecipeData } from "@/lib/recipe-schema";
import { SignInButton } from "../auth-button";

type Message =
  | { id: string; role: "user"; content: string }
  | {
      id: string;
      role: "assistant";
      content: string;
      changeSummary: string[];
      updatedRecipe: RecipeData | null;
      applied: boolean;
    }
  | { id: string; role: "error"; content: string };

const SUGGESTIONS = [
  "Scale this to 5 servings",
  "Make it dairy-free",
  "What can I substitute if I'm missing an ingredient?",
  "How do I know when it's done?",
];

/**
 * AI Sous-Chef copilot.
 * Phones: a bottom sheet opened by a floating button.
 * Large screens (lg:): a sticky side panel next to the recipe.
 * One component instance serves both layouts so the conversation is never lost.
 */
export function SousChef({
  recipe,
  signedIn,
  applyHint,
  onApply,
}: {
  recipe: RecipeData;
  signedIn: boolean;
  /** Shown under the Apply button, e.g. "Changes are saved to your cookbook". */
  applyHint: string;
  onApply: (updated: RecipeData) => Promise<boolean>;
}) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [pending, setPending] = useState(false);
  const [applyingId, setApplyingId] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const sheetHidden = !isDesktop && !open;

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, pending]);

  // Lock page scroll behind the mobile sheet and close it with Escape.
  useEffect(() => {
    if (!open || isDesktop) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, isDesktop]);

  async function send(text: string) {
    const message = text.trim();
    if (!message || pending) return;

    const history: ChatTurn[] = messages
      .filter((m): m is Exclude<Message, { role: "error" }> => m.role !== "error")
      .slice(-10)
      .map((m) => ({ role: m.role, content: m.content.slice(0, 4000) }));

    setMessages((current) => [...current, { id: crypto.randomUUID(), role: "user", content: message }]);
    setInput("");
    setPending(true);

    try {
      const response = await fetch("/api/ai-edit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recipe, message, history }),
      });
      const data = (await response.json().catch(() => null)) as AIEditResponse | ApiError | null;
      if (!response.ok || !data || "error" in data) {
        throw new Error(data && "error" in data ? data.error : "The Sous-Chef is unavailable right now.");
      }
      setMessages((current) => [
        ...current,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          content: data.reply,
          changeSummary: data.changeSummary,
          updatedRecipe: data.hasChanges ? data.updatedRecipe : null,
          applied: false,
        },
      ]);
    } catch (error) {
      setMessages((current) => [
        ...current,
        {
          id: crypto.randomUUID(),
          role: "error",
          content: error instanceof Error ? error.message : "Something went wrong. Please try again.",
        },
      ]);
    } finally {
      setPending(false);
    }
  }

  async function apply(messageId: string, updated: RecipeData) {
    setApplyingId(messageId);
    const ok = await onApply(updated);
    setApplyingId(null);
    if (ok) {
      setMessages((current) =>
        current.map((m) =>
          m.role === "assistant" ? (m.id === messageId ? { ...m, applied: true } : { ...m, updatedRecipe: m.applied ? m.updatedRecipe : null }) : m,
        ),
      );
    }
  }

  return (
    <>
      {/* Floating trigger: phones and tablets only */}
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          setTimeout(() => inputRef.current?.focus(), 250);
        }}
        className={cx(
          "bottom-safe-fab fixed right-4 z-30 inline-flex min-h-14 items-center gap-2 rounded-full bg-stone-900 px-5 text-lg font-bold text-white shadow-xl transition active:scale-95 md:bottom-6 lg:hidden",
          open && "pointer-events-none opacity-0",
        )}
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <Sparkles className="size-6 text-amber-300" aria-hidden />
        Ask Sous-Chef
      </button>

      {/* Backdrop for the mobile sheet */}
      <div
        className={cx(
          "fixed inset-0 z-40 bg-stone-900/50 transition-opacity lg:hidden",
          open ? "opacity-100" : "pointer-events-none opacity-0",
        )}
        onClick={() => setOpen(false)}
        aria-hidden
      />

      <aside
        aria-label="AI Sous-Chef"
        role={!isDesktop && open ? "dialog" : undefined}
        aria-modal={!isDesktop && open ? true : undefined}
        inert={sheetHidden}
        className={cx(
          // Mobile: bottom sheet
          "pb-safe fixed inset-x-0 bottom-0 z-50 flex h-[90dvh] flex-col rounded-t-3xl bg-white shadow-2xl transition-transform duration-300 ease-out",
          open ? "translate-y-0" : "translate-y-full",
          // Desktop: sticky side panel
          "lg:sticky lg:top-24 lg:z-0 lg:h-[calc(100dvh-8rem)] lg:translate-y-0 lg:rounded-3xl lg:border lg:border-stone-200 lg:pb-0 lg:shadow-sm",
        )}
      >
        <div className="flex items-center justify-between gap-3 border-b border-stone-100 px-4 py-2">
          <div className="flex items-center gap-2.5">
            <span className="grid size-10 place-items-center rounded-full bg-stone-900 text-amber-300">
              <ChefHat className="size-5" aria-hidden />
            </span>
            <div>
              <h2 className="text-lg font-bold leading-tight">AI Sous-Chef</h2>
              <p className="text-sm text-stone-500">Substitutions, scaling, dietary swaps</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="grid size-12 place-items-center rounded-full text-stone-600 hover:bg-stone-100 lg:hidden"
          >
            <X className="size-6" aria-hidden />
            <span className="sr-only">Close Sous-Chef</span>
          </button>
        </div>

        {!signedIn ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
            <Sparkles className="size-10 text-amber-500" aria-hidden />
            <p className="text-lg text-stone-700">
              Sign in to ask the Sous-Chef about substitutions, scaling and dietary changes, and apply them to your recipe.
            </p>
            <SignInButton />
          </div>
        ) : (
          <>
            <div ref={scrollRef} className="flex flex-1 flex-col gap-3 overflow-y-auto overscroll-contain px-4 py-4" aria-live="polite">
              {messages.length === 0 && (
                <div className="flex flex-col gap-3">
                  <p className="text-base text-stone-600">
                    Ask anything about <strong className="text-stone-900">{recipe.title}</strong>. For example:
                  </p>
                  <div className="flex flex-col gap-2.5">
                    {SUGGESTIONS.map((suggestion) => (
                      <button
                        key={suggestion}
                        type="button"
                        onClick={() => void send(suggestion)}
                        className="min-h-12 rounded-xl border border-stone-200 bg-stone-50 px-4 py-2 text-left text-base font-medium text-stone-800 hover:border-emerald-300 hover:bg-emerald-50"
                      >
                        {suggestion}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {messages.map((message) => {
                if (message.role === "user") {
                  return (
                    <div key={message.id} className="ml-8 self-end rounded-2xl rounded-br-md bg-emerald-700 px-4 py-3 text-base text-white">
                      {message.content}
                    </div>
                  );
                }
                if (message.role === "error") {
                  return (
                    <div key={message.id} role="alert" className="mr-8 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-base text-red-800">
                      {message.content}
                    </div>
                  );
                }
                return (
                  <div key={message.id} className="mr-4 flex flex-col gap-3 rounded-2xl rounded-bl-md bg-stone-100 px-4 py-3">
                    <p className="whitespace-pre-line text-base leading-relaxed text-stone-900">{message.content}</p>
                    {message.changeSummary.length > 0 && (message.updatedRecipe || message.applied) && (
                      <ul className="flex flex-col gap-1 rounded-xl bg-white px-3 py-2 text-base text-stone-700">
                        {message.changeSummary.map((change) => (
                          <li key={change} className="flex gap-2">
                            <span aria-hidden>•</span>
                            {change}
                          </li>
                        ))}
                      </ul>
                    )}
                    {message.applied ? (
                      <p className="inline-flex min-h-12 items-center gap-2 text-base font-bold text-emerald-700">
                        <Check className="size-5" aria-hidden /> Changes applied
                      </p>
                    ) : (
                      message.updatedRecipe && (
                        <div className="flex flex-col gap-1.5">
                          <button
                            type="button"
                            disabled={applyingId !== null}
                            onClick={() => message.updatedRecipe && void apply(message.id, message.updatedRecipe)}
                            className="inline-flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-emerald-700 px-5 text-lg font-bold text-white shadow-sm hover:bg-emerald-800 active:scale-[0.98] disabled:opacity-60"
                          >
                            {applyingId === message.id ? (
                              <Loader2 className="size-6 animate-spin" aria-hidden />
                            ) : (
                              <Check className="size-6" aria-hidden />
                            )}
                            Apply Changes to Recipe
                          </button>
                          <p className="text-sm text-stone-500">{applyHint}</p>
                        </div>
                      )
                    )}
                  </div>
                );
              })}

              {pending && (
                <div className="mr-8 flex items-center gap-2 rounded-2xl bg-stone-100 px-4 py-3 text-base text-stone-600" role="status">
                  <Loader2 className="size-5 animate-spin" aria-hidden />
                  The Sous-Chef is thinking…
                </div>
              )}
            </div>

            <form
              className="flex items-end gap-2 border-t border-stone-100 p-3"
              onSubmit={(event) => {
                event.preventDefault();
                void send(input);
              }}
            >
              <label htmlFor="sous-chef-input" className="sr-only">
                Ask the Sous-Chef
              </label>
              <textarea
                id="sous-chef-input"
                ref={inputRef}
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                    event.preventDefault();
                    void send(input);
                  }
                }}
                rows={1}
                maxLength={1000}
                placeholder="e.g. Can I use Arborio instead of sushi rice?"
                className="max-h-36 min-h-12 flex-1 resize-none rounded-xl border border-stone-300 bg-white px-4 py-3 text-base leading-snug placeholder:text-stone-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
              />
              <button
                type="submit"
                disabled={pending || !input.trim()}
                className="grid size-12 shrink-0 place-items-center rounded-xl bg-emerald-700 text-white hover:bg-emerald-800 disabled:bg-stone-300"
              >
                <Send className="size-5" aria-hidden />
                <span className="sr-only">Send</span>
              </button>
            </form>
          </>
        )}
      </aside>
    </>
  );
}
