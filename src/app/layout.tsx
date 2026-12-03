import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { BottomNav, BottomNavView } from "@/components/bottom-nav";
import { SiteHeader, SiteHeaderView } from "@/components/site-header";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "CleanPlate: AI Recipe Manager & Smart Shopping List",
    template: "%s · CleanPlate",
  },
  description:
    "Paste any recipe link, get a clean recipe, a tappable shopping checklist, and an AI Sous-Chef for substitutions and scaling.",
  applicationName: "CleanPlate",
  appleWebApp: { capable: true, title: "CleanPlate", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#047857",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full">
      <body className="flex min-h-full flex-col font-sans text-base leading-relaxed antialiased">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:rounded-lg focus:bg-white focus:px-4 focus:py-3 focus:shadow"
        >
          Skip to content
        </a>
        <Suspense fallback={<SiteHeaderView pathname="" />}>
          <SiteHeader />
        </Suspense>
        <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 pb-32 pt-4 md:px-6 md:pb-16 md:pt-8">
          {children}
        </main>
        <Suspense fallback={<BottomNavView pathname="" />}>
          <BottomNav />
        </Suspense>
      </body>
    </html>
  );
}
