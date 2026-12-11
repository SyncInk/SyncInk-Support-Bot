"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Home, GitCommit, Sparkles, Layers, UserPlus, ChevronDown, ChevronUp } from "lucide-react";
import { LayoutGroup, motion } from "framer-motion";
import { useLiquid } from "@/components/liquid/LiquidProvider";
import { LiquidButton, LiquidGlass } from "@/components/liquid/LiquidSurface";
import { navigateWithViewTransition } from "@/lib/view-transitions";

const DOCK_ITEMS = [
  { id: "home", label: "Home", href: "/", icon: Home, accent: "text-brand-200" },
  { id: "updates", label: "Updates", href: "/updates", icon: GitCommit, accent: "text-cyan-300" },
  { id: "audia", label: "Audia AI", href: "/audia", icon: Sparkles, accent: "text-brand-200" },
  { id: "apply", label: "Join team", href: "/apply", icon: UserPlus, accent: "text-emerald-300" },
  { id: "console", label: "Console", href: "/dashboard", icon: Layers, accent: "text-sky-300" },
] as const;

const APPLE_SPRING = {
  type: "spring" as const,
  stiffness: 380,
  damping: 30,
  mass: 0.9,
};

/**
 * Floating Quick-Navigation Capsule:
 * Rendered WITHOUT any parent `transform`, `opacity<1`, `filter`, or `will-change` wrapper
 * so Chromium `backdrop-filter: url(#lg-*)` reads both the parallax backdrop ticks/ring
 * and scrolling page headings directly beneath the dock.
 */
export function LiquidFloatingDock() {
  const pathname = usePathname() || "/";
  const router = useRouter();
  const { reducedMotion } = useLiquid();

  const hideOnRoute =
    pathname.startsWith("/dashboard/security") ||
    pathname.startsWith("/dashboard/tickets") ||
    pathname.startsWith("/dashboard/admin") ||
    pathname.startsWith("/lab/") ||
    pathname === "/login";
  const [collapsed, setCollapsed] = useState(true);

  if (hideOnRoute) return null;

  if (collapsed) {
    return (
      <div className="fixed bottom-4 right-4 z-40 hidden md:block">
        <LiquidButton
          tone="glass"
          priority={2}
          bezelWidth={18}
          glassThickness={56}
          onClick={() => setCollapsed(false)}
          aria-label="Open quick navigation bar"
          aria-expanded={false}
          className="h-11 px-4 rounded-full text-xs font-medium text-text-hi hover:text-white touch-manipulation"
        >
          <ChevronUp className="w-3.5 h-3.5 text-brand-200" />
          <span>Quick nav</span>
        </LiquidButton>
      </div>
    );
  }

  return (
    <nav
      aria-label="Quick navigation bar"
      className="fixed bottom-4 right-4 z-40 hidden md:block max-w-[calc(100vw-32px)]"
    >
      <LiquidGlass
        variant="capsule"
        accent="neutral"
        priority={3}
        bezelWidth={20}
        glassThickness={64}
        className="px-2.5 py-1.5 rounded-full flex items-center gap-1 overflow-x-auto no-scrollbar max-w-full"
      >
        <LayoutGroup id="floating-quick-nav">
          {DOCK_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.id}
                href={item.href}
                prefetch={item.href.startsWith("/dashboard") ? false : undefined}
                onClick={(e) => {
                  if (!item.href.includes("#")) {
                    e.preventDefault();
                    navigateWithViewTransition(router, item.href);
                  }
                }}
                className={`relative z-10 min-h-[40px] px-3 py-1.5 rounded-full text-xs font-medium flex items-center gap-1.5 shrink-0 transition-colors ${
                  isActive ? "text-text-hi font-semibold" : "text-text-mid hover:text-white"
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="quick-nav-lens"
                    transition={reducedMotion ? { duration: 0 } : APPLE_SPRING}
                    aria-hidden="true"
                    className="absolute inset-0 rounded-full bg-brand-500/28 border border-brand-200/40 shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]"
                  />
                )}
                <Icon className={`relative z-10 w-3.5 h-3.5 ${item.accent}`} />
                <span className="relative z-10 lg-crisp-text">{item.label}</span>
              </Link>
            );
          })}
        </LayoutGroup>

        <button
          type="button"
          onClick={() => setCollapsed(true)}
          aria-label="Collapse quick navigation bar"
          aria-expanded={true}
          className="relative z-10 min-h-[40px] min-w-[40px] rounded-full flex items-center justify-center text-text-mid hover:text-white hover:bg-white/[0.08] transition-colors shrink-0"
        >
          <ChevronDown className="w-4 h-4" />
        </button>
      </LiquidGlass>
    </nav>
  );
}
