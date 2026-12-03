"use client";

import { Check } from "lucide-react";
import { cx } from "@/lib/cx";

/**
 * Tap a step to mark it as the one you're on. Earlier steps are shown as done,
 * so you can keep your place with one (messy) tap.
 */
export function InstructionSteps({
  steps,
  currentStep,
  onSelect,
}: {
  steps: string[];
  currentStep: number | null;
  onSelect: (index: number | null) => void;
}) {
  return (
    <section aria-labelledby="steps-heading" className="flex flex-col gap-3">
      <div className="flex items-end justify-between gap-3">
        <h2 id="steps-heading" className="text-2xl font-bold">
          Instructions
        </h2>
        {currentStep !== null && (
          <button
            type="button"
            onClick={() => onSelect(null)}
            className="min-h-12 rounded-xl px-3 text-base font-semibold text-stone-600 hover:bg-stone-100"
          >
            Clear progress
          </button>
        )}
      </div>
      <p className="text-base text-stone-600">Tap the step you&apos;re working on to keep your place.</p>
      <ol className="flex flex-col gap-3">
        {steps.map((step, index) => {
          const isCurrent = currentStep === index;
          const isDone = currentStep !== null && index < currentStep;
          return (
            <li key={`${index}-${step.slice(0, 24)}`}>
              <button
                type="button"
                aria-current={isCurrent ? "step" : undefined}
                onClick={() => onSelect(isCurrent ? null : index)}
                className={cx(
                  "flex w-full items-start gap-4 rounded-2xl border-2 p-4 text-left transition active:scale-[0.99]",
                  isCurrent && "border-amber-400 bg-amber-50 shadow-md",
                  isDone && "border-stone-200 bg-stone-100",
                  !isCurrent && !isDone && "border-stone-200 bg-white hover:border-stone-300",
                )}
              >
                <span
                  className={cx(
                    "grid size-10 shrink-0 place-items-center rounded-full text-lg font-bold",
                    isCurrent && "bg-amber-500 text-white",
                    isDone && "bg-emerald-600 text-white",
                    !isCurrent && !isDone && "bg-stone-100 text-stone-700",
                  )}
                  aria-hidden
                >
                  {isDone ? <Check className="size-5" strokeWidth={3} /> : index + 1}
                </span>
                <span className="flex flex-col gap-1">
                  {isCurrent && <span className="text-sm font-bold uppercase tracking-wide text-amber-700">Current step</span>}
                  <span
                    className={cx(
                      "text-lg leading-relaxed",
                      isDone ? "text-stone-500" : "text-stone-900",
                      isCurrent && "text-xl",
                    )}
                  >
                    <span className="sr-only">Step {index + 1}{isDone ? " (done)" : ""}: </span>
                    {step}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      {currentStep !== null && currentStep < steps.length - 1 && (
        <button
          type="button"
          onClick={() => onSelect(currentStep + 1)}
          className="min-h-14 rounded-2xl bg-amber-500 px-5 text-lg font-bold text-white shadow-sm hover:bg-amber-600 active:scale-[0.98]"
        >
          Next step ({currentStep + 2} of {steps.length})
        </button>
      )}
    </section>
  );
}
