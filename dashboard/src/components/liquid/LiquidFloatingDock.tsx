"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Home, GitCommit, Sparkles, Layers, UserPlus, ChevronDown, ChevronUp } from "lucide-react";
import { motion, AnimatePresence, LayoutGroup } from "framer-motion";
import { useLiquid } from "@/components/liquid/LiquidProvider";
import { LiquidGlass } from "@/components/liquid/LiquidSurface";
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
 * Floating Quick-Navigation Capsule powered exclusively by the single
 * Apple Liquid Glass engine (`LiquidGlass` + `useLiquidGlass`) and Framer Motion `layoutId`.
 */
export function LiquidFloatingDock() {
  const pathname = usePathname() || "/";
  const router = useRouter();
  const { reducedMotion } = useLiquid();

  const hideOnRoute =
    pathname.startsWith("/dashboard/security") ||
    pathname.startsWith("/dashboard/tickets") ||
    pathname.startsWith("/dashboard/admin") ||
    pathname === "/login";
  const [collapsed, setCollapsed] = useState(true);

  if (hideOnRoute) return null;

  return (
    <div className="fixed bottom-4 right-4 z-40 pointer-events-none max-w-[calc(100vw-32px)] hidden md:grid items-end justify-items-end">
      <AnimatePresence initial={false}>
        {collapsed ? (
          <motion.button
            key="dock-pill-min"
            type="button"
            initial={reducedMotion ? { opacity: 1 } : { opacity: 0, scale: 0.88 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={
              reducedMotion
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.88, transition: { duration: 0.14 } }
            }
            transition={APPLE_SPRING}
            style={{ gridArea: "1 / 1", transformOrigin: "bottom right" }}
            onClick={() => setCollapsed(false)}
            aria-label="Open quick navigation bar"
            aria-expanded={false}
            className="pointer-events-auto liquid-glass-btn liquid-btn-glass min-h-[44px] px-4 py-2 rounded-full text-xs font-medium text-text-hi hover:text-white flex items-center gap-2 shadow-elevated touch-manipulation"
          >
            <ChevronUp className="w-3.5 h-3.5 text-brand-200" />
            <span>Quick nav</span>
          </motion.button>
        ) : (
          <motion.nav
            key="dock-expanded"
            aria-label="Quick navigation bar"
            initial={reducedMotion ? { opacity: 1 } : { opacity: 0, scale: 0.88 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={
              reducedMotion
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.88, transition: { duration: 0.15 } }
            }
            transition={APPLE_SPRING}
            style={{ gridArea: "1 / 1", transformOrigin: "bottom right" }}
            className="pointer-events-auto"
          >
            <LiquidGlass
              variant="capsule"
              accent="purple"
              priority={3}
              className="px-2.5 py-1.5 rounded-full flex items-center gap-1 shadow-elevated overflow-x-auto no-scrollbar max-w-full"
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
                      className={`relative z-10 min-h-[44px] px-3 py-2 rounded-full text-xs font-medium flex items-center gap-1.5 shrink-0 transition-colors ${
                        isActive ? "text-text-hi font-semibold" : "text-text-mid hover:text-white"
                      }`}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="quick-nav-lens"
                          transition={reducedMotion ? { duration: 0 } : APPLE_SPRING}
                          aria-hidden="true"
                          className="absolute inset-0 rounded-full bg-brand-500/30 border border-brand-200/40 shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]"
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
                className="relative z-10 min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center text-text-mid hover:text-white hover:bg-white/[0.08] transition-colors shrink-0"
              >
                <ChevronDown className="w-4 h-4" />
              </button>
            </LiquidGlass>
          </motion.nav>
        )}
      </AnimatePresence>
    </div>
  );
}
