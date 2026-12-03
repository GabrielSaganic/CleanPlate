import { ClipboardList, Sparkles, SunMedium } from "lucide-react";
import { RecipeIngest } from "@/components/recipe-ingest";

export default function HomePage() {
  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-3 pt-2">
        <h1 className="text-3xl font-extrabold leading-tight tracking-tight text-stone-900 md:text-5xl">
          Any recipe. <span className="text-emerald-700">Zero clutter.</span>
        </h1>
        <p className="max-w-2xl text-lg leading-relaxed text-stone-700">
          Paste a recipe link or text. Get a clean recipe, a shopping checklist sorted by aisle, and an AI Sous-Chef for
          swaps and scaling.
        </p>
      </section>

      <RecipeIngest />

      <section aria-labelledby="how-heading" className="flex flex-col gap-3">
        <h2 id="how-heading" className="text-xl font-bold">
          How it works
        </h2>
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <Feature
            icon={<ClipboardList className="size-6" aria-hidden />}
            title="Shop smarter"
            text="Tap what you already have at home. Copy the rest as a tidy list for WhatsApp or Notes."
          />
          <Feature
            icon={<Sparkles className="size-6" aria-hidden />}
            title="Ask the Sous-Chef"
            text="“Can I use Arborio instead of sushi rice?” Get an honest answer and an updated recipe in one tap."
          />
          <Feature
            icon={<SunMedium className="size-6" aria-hidden />}
            title="Cook hands-free"
            text="Cook Mode keeps your screen awake. Tap a step to keep your place."
          />
        </ul>
      </section>
    </div>
  );
}

function Feature({ icon, title, text }: { icon: React.ReactNode; title: string; text: string }) {
  return (
    <li className="flex gap-3 rounded-2xl border border-stone-200 bg-white p-4">
      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-700">{icon}</span>
      <div>
        <h3 className="text-lg font-bold">{title}</h3>
        <p className="text-base text-stone-600">{text}</p>
      </div>
    </li>
  );
}
