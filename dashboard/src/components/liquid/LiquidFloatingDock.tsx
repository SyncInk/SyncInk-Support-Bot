"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Home, GitCommit, Sparkles, Layers, UserPlus, ChevronDown, ChevronUp } from "lucide-react";
import { AnimatePresence, LayoutGroup, motion } from "framer-motion";
import { useLiquid } from "@/components/liquid/LiquidProvider";
import { LiquidButton, LiquidGlass } from "@/components/liquid/LiquidSurface";
import { navigateWithViewTransition } from "@/lib/view-transitions";

const DOCK_ITEMS = [
  { id: "home", label: "Home", href: "/", icon: Home, accent: "text-brand-200" },
  { id: "updates", label: "Updates", href: "/updates", icon: GitCommit, accent: "text-cyan-300" },
  { id: "audia", label: "Audia AI", href: "/audia", icon: Sparkles, accent: "text-brand-200" },
  { id: "apply", label: "Join team", href: "/apply", icon: UserPlus, accent: "text-emerald-300" },
  { id: "console", label: "Console (sign in)", href: "/dashboard", icon: Layers, accent: "text-sky-300" },
] as const;

const APPLE_SPRING = {
  type: "spring" as const,
  stiffness: 340,
  damping: 32,
  mass: 0.85,
};

/**
 * Floating Quick-Navigation Capsule:
 * Rendered WITHOUT any parent `transform`, `opacity<1`, `filter`, or `will-change` wrapper
 * at rest so Chromium `backdrop-filter: url(#lg-*)` reads both the parallax backdrop ticks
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
  const [isSignedIn, setIsSignedIn] = useState(false);

  // Same session check as the homepage CTA so the console item does not
  // read "Console (sign in)" for signed-in users.
  useEffect(() => {
    let mounted = true;
    fetch("/api/auth/me", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) return;
        const data = await res.json();
        if (mounted) setIsSignedIn(Boolean(data.authenticated && data.user));
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  // Fade the dock out while the page is scrolling so it never sits on top of
  // content/controls the user is trying to read or tap; it returns when idle.
  const [scrolling, setScrolling] = useState(false);
  const idleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const onScroll = () => {
      if (window.scrollY < 10) {
        if (idleTimer.current) clearTimeout(idleTimer.current);
        setScrolling(false);
        return;
      }
      setScrolling(true);
      setCollapsed(true);
      if (idleTimer.current) clearTimeout(idleTimer.current);
      idleTimer.current = setTimeout(() => setScrolling(false), 900);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (idleTimer.current) clearTimeout(idleTimer.current);
    };
  }, []);

  if (hideOnRoute) return null;

  return (
    <div
      aria-hidden={scrolling || undefined}
      // 1.5rem offset (not 1rem): the liquid-glass displacement/shadow renders
      // beyond the pill's border box, so a 16px margin left the rounded right
      // corner visually clipped at the viewport edge (verified at 1024px).
      className={`fixed z-40 hidden md:block box-border max-w-[calc(100vw-3rem)] transition-[opacity,transform] duration-300 ${
        scrolling ? "opacity-0 translate-y-2 pointer-events-none" : "opacity-100"
      }`}
      style={{
        bottom: "calc(1.5rem + env(safe-area-inset-bottom, 0px))",
        right: "calc(1.5rem + env(safe-area-inset-right, 0px))",
      }}
    >
      <AnimatePresence mode="wait" initial={false}>
        {collapsed ? (
          <motion.div
            key="dock-collapsed"
            initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
            transition={reducedMotion ? { duration: 0.1 } : { duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          >
            <LiquidButton
              tone="glass"
              priority={2}
              bezelWidth={18}
              glassThickness={56}
              magnetic={0}
              onClick={() => setCollapsed(false)}
              aria-label="Open quick navigation bar"
              aria-expanded={false}
              className="h-11 min-h-[44px] max-w-full px-4 rounded-full text-xs font-medium text-text-hi hover:text-white touch-manipulation"
            >
              <ChevronUp className="w-3.5 h-3.5 text-brand-200" />
              <span>Quick nav</span>
            </LiquidButton>
          </motion.div>
        ) : (
          <motion.nav
            key="dock-expanded"
            aria-label="Quick navigation bar"
            initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
            transition={reducedMotion ? { duration: 0.1 } : { duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            <LiquidGlass
              variant="capsule"
              accent="neutral"
              priority={3}
              bezelWidth={20}
              glassThickness={64}
              className="quick-nav-dock px-2.5 py-1.5 rounded-full flex items-center gap-1 overflow-x-auto no-scrollbar max-w-[calc(100vw-3rem)]"
            >
              <LayoutGroup id="floating-quick-nav">
                <div
                  className="flex items-center gap-1"
                  onMouseLeave={() => setHoveredId(null)}
                >
                  {DOCK_ITEMS.map((item) => {
                    const Icon = item.icon;
                    const isActive =
                      item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
                    const isHovered = hoveredId === item.id;
                    return (
                      <Link
                        key={item.id}
                        href={item.href}
                        prefetch={item.href.startsWith("/dashboard") ? false : undefined}
                        onMouseEnter={() => setHoveredId(item.id)}
                        onClick={(e) => {
                          if (!item.href.includes("#")) {
                            e.preventDefault();
                            navigateWithViewTransition(router, item.href);
                          }
                        }}
                        className={`relative z-10 min-h-[44px] px-3 py-1.5 rounded-full text-xs font-medium flex items-center gap-1.5 shrink-0 transition-[color,transform] duration-200 active:scale-[0.97] ${
                          isActive ? "text-text-hi font-semibold" : "text-text-mid hover:text-white"
                        }`}
                      >
                        {isActive && (
                          <motion.span
                            layoutId="quick-nav-lens"
                            transition={reducedMotion ? { duration: 0 } : APPLE_SPRING}
                            aria-hidden="true"
                            className="absolute inset-0 rounded-full bg-brand-500/24 border border-brand-200/35 shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]"
                          />
                        )}
                        {isHovered && !isActive && !reducedMotion && (
                          <motion.span
                            layoutId="quick-nav-hover"
                            transition={APPLE_SPRING}
                            aria-hidden="true"
                            className="absolute inset-0 rounded-full bg-white/[0.08] border border-white/[0.14] pointer-events-none"
                          />
                        )}
                        <Icon className={`relative z-10 w-3.5 h-3.5 ${item.accent}`} />
                        <span className="relative z-10 lg-crisp-text whitespace-nowrap">
                          {item.id === "console"
                            ? isSignedIn
                              ? "Open Console"
                              : "Console (sign in)"
                            : item.label}
                        </span>
                      </Link>
                    );
                  })}
                </div>
              </LayoutGroup>

              <button
                type="button"
                onClick={() => setCollapsed(true)}
                aria-label="Collapse quick navigation bar"
                aria-expanded={true}
                className="relative z-10 min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center text-text-mid hover:text-white hover:bg-white/[0.08] active:scale-[0.95] transition-all duration-200 shrink-0"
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
