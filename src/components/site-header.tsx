"use client";

import { ChefHat } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx } from "@/lib/cx";
import { AuthButton } from "./auth-button";
import { isActivePath, NAV_ITEMS } from "./nav-items";

export function SiteHeader() {
  return <SiteHeaderView pathname={usePathname()} />;
}

/** Rendered with an empty pathname in the prerendered shell, then hydrated. */
export function SiteHeaderView({ pathname }: { pathname: string }) {

  return (
    <header className="sticky top-0 z-30 border-b border-stone-200 bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/80">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 md:px-6">
        <Link
          href="/"
          className="flex min-h-12 items-center gap-2 rounded-lg text-xl font-bold tracking-tight text-stone-900"
        >
          <span className="grid size-9 place-items-center rounded-xl bg-emerald-700 text-white">
            <ChefHat className="size-5" aria-hidden />
          </span>
          CleanPlate
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active = isActivePath(pathname, href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cx(
                  "flex min-h-12 items-center gap-2 rounded-xl px-4 text-base font-semibold transition-colors",
                  active ? "bg-emerald-50 text-emerald-800" : "text-stone-700 hover:bg-stone-100",
                )}
              >
                <Icon className="size-5" aria-hidden />
                {label}
              </Link>
            );
          })}
        </nav>

        <AuthButton />
      </div>
    </header>
  );
}
