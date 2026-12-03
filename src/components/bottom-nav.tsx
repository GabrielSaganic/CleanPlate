"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx } from "@/lib/cx";
import { isActivePath, NAV_ITEMS } from "./nav-items";

/** Thumb-reachable navigation for phones; hidden from md: upwards. */
export function BottomNav() {
  return <BottomNavView pathname={usePathname()} />;
}

/** Rendered with an empty pathname in the prerendered shell, then hydrated. */
export function BottomNavView({ pathname }: { pathname: string }) {

  return (
    <nav
      aria-label="Main"
      className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-stone-200 bg-white/95 backdrop-blur md:hidden"
    >
      <ul className="mx-auto grid max-w-md grid-cols-3">
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const active = isActivePath(pathname, href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cx(
                  "flex min-h-16 flex-col items-center justify-center gap-0.5 text-sm font-semibold transition-colors",
                  active ? "text-emerald-700" : "text-stone-600 active:text-stone-900",
                )}
              >
                <span
                  className={cx(
                    "grid h-8 w-14 place-items-center rounded-full transition-colors",
                    active && "bg-emerald-100",
                  )}
                >
                  <Icon className="size-6" aria-hidden strokeWidth={active ? 2.5 : 2} />
                </span>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
