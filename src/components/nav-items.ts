import { BookOpen, Compass, Home, type LucideIcon } from "lucide-react";

export const NAV_ITEMS: Array<{ href: "/" | "/dashboard" | "/explore"; label: string; icon: LucideIcon }> = [
  { href: "/", label: "Home", icon: Home },
  { href: "/dashboard", label: "My Recipes", icon: BookOpen },
  { href: "/explore", label: "Explore", icon: Compass },
];

export function isActivePath(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}
