"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion, MotionConfig } from "framer-motion";
import {
  ArrowLeft,
  ArrowUpRight,
  Home,
  Layers,
  MessageSquare,
  Search,
  X,
} from "lucide-react";
import { PublicNavbar } from "@/components/PublicNavbar";
import { PublicFooter } from "@/components/PublicFooter";
import { transition, spring } from "@/lib/motion-tokens";
import { LiquidGlass, LiquidButton } from "@/components/liquid/LiquidSurface";
import { SUPPORT_SERVER_INVITE_URL } from "@/lib/invites";

const KNOWN_ROUTES = [
  {
    path: "/",
    title: "Platform Overview",
    desc: "Bot suite, telemetry, and invites",
  },
  {
    path: "/updates",
    title: "Updates & Changelog",
    desc: "Version releases and live repository feed",
  },
  {
    path: "/dashboard/radio",
    title: "SyncInk Radio Dashboard",
    desc: "Stations, Audia AI settings, and audio stats (sign in required)",
  },
  {
    path: "/dashboard/tickets",
    title: "Ticket Bot Console",
    desc: "Private thread panels and encrypted transcripts (sign in required)",
  },
  {
    path: "/audia",
    title: "Audia AI Specification",
    desc: "Taste vector engine and 6-stage pipeline docs",
  },
  {
    path: "/apply",
    title: "Team Applications",
    desc: "Apply for SyncInk Staff or Developer roles",
  },
  {
    path: "/faq",
    title: "Frequently Asked Questions",
    desc: "Setup commands, permissions, and troubleshooting",
  },
  {
    path: "/report",
    title: "Incident & Recovery Desk",
    desc: "Report data loss or platform issues",
  },
];

export function NotFoundClient() {
  const pathname = usePathname() || "/unknown";
  const router = useRouter();
  const [routeFilter, setRouteFilter] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (
        e.key === "/" &&
        document.activeElement?.tagName !== "INPUT" &&
        document.activeElement?.tagName !== "TEXTAREA"
      ) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const filteredRoutes = useMemo(() => {
    const q = routeFilter.trim().toLowerCase();
    if (!q) return KNOWN_ROUTES;
    return KNOWN_ROUTES.filter(
      (r) =>
        r.path.toLowerCase().includes(q) ||
        r.title.toLowerCase().includes(q) ||
        r.desc.toLowerCase().includes(q)
    );
  }, [routeFilter]);

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen text-slate-100 flex flex-col font-sans overflow-x-hidden selection:bg-brand-blue selection:text-white pb-16">
        <PublicNavbar />

        <main className="flex-1 flex items-center justify-center px-4 sm:px-6 lg:px-8 py-12 sm:py-20">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={spring.liquid}
            className="relative z-10 w-full max-w-3xl space-y-6"
          >
            {/* Primary Route Diagnostic Panel */}
            <LiquidGlass variant="surface" accent="blue" physics className="rounded-2xl overflow-hidden">
              <div className="px-4 sm:px-6 py-3 border-b border-white/[0.08] bg-white/[0.02] flex flex-wrap items-center justify-between gap-2 relative z-10">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-red-500/15 border border-red-400/30 font-mono text-[11px] font-medium text-red-200 shrink-0 tabular-nums">
                    404
                  </span>
                  <span className="font-mono text-xs text-slate-400 truncate">
                    GET <span className="text-slate-100">{pathname}</span>
                  </span>
                </div>
                <span className="font-mono text-[11px] text-slate-400">
                  syncink.site
                </span>
              </div>

              <div className="p-6 sm:p-8 space-y-6 relative z-10">
                <div className="space-y-2.5 max-w-xl">
                  <h1 className="text-2xl sm:text-4xl font-semibold text-white tracking-tight leading-[1.15]">
                    This page couldn&apos;t be found
                  </h1>
                  <p className="text-sm sm:text-[15px] text-slate-300 leading-relaxed">
                    No route matches <code className="font-mono text-slate-100 bg-white/[0.07] px-1.5 py-0.5 rounded-md border border-white/[0.1] text-xs break-all">{pathname}</code>. Check the URL or pick one of the active endpoints below.
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 pt-1">
                  <LiquidButton
                    href="/"
                    tone="primary"
                    physicsGroup="404-actions"
                    className="h-11 px-5 rounded-full text-sm font-medium whitespace-nowrap shrink-0"
                  >
                    <Home className="w-4 h-4" />
                    <span>Return home</span>
                  </LiquidButton>

                  <LiquidButton
                    type="button"
                    tone="glass"
                    physicsGroup="404-actions"
                    onClick={() => router.back()}
                    className="h-11 px-5 rounded-full text-sm font-medium whitespace-nowrap shrink-0"
                  >
                    <ArrowLeft className="w-4 h-4 text-slate-300" />
                    <span>Go back</span>
                  </LiquidButton>

                  <LiquidButton
                    href="/dashboard"
                    tone="glass"
                    physicsGroup="404-actions"
                    className="h-11 px-5 rounded-full text-sm font-medium whitespace-nowrap shrink-0"
                  >
                    <Layers className="w-4 h-4 text-sky-300" />
                    <span>Console (sign in)</span>
                  </LiquidButton>

                  <LiquidButton
                    href={SUPPORT_SERVER_INVITE_URL}
                    external
                    tone="ghost"
                    physicsGroup="404-actions"
                    className="h-11 px-4 rounded-full text-sm font-medium whitespace-nowrap shrink-0"
                  >
                    <MessageSquare className="w-4 h-4" />
                    <span>Support Discord</span>
                  </LiquidButton>
                </div>
              </div>
            </LiquidGlass>

            {/* Destination Directory + Quick Filter */}
            <LiquidGlass variant="surface" className="rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 relative z-10">
                <div>
                  <h2 className="text-sm font-medium text-white">
                    Active destinations
                  </h2>
                  <p className="text-xs text-slate-400">
                    Jump directly to a section on syncink.site
                  </p>
                </div>

                <div className="relative sm:w-64">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none z-10" />
                  <input
                    ref={searchRef}
                    type="text"
                    value={routeFilter}
                    onChange={(e) => setRouteFilter(e.target.value)}
                    placeholder="Filter routes..."
                    className="liquid-glass-input w-full h-9 rounded-full pl-8 pr-8 text-base sm:text-xs text-slate-100 placeholder-slate-400 focus:outline-none transition-all"
                  />
                  {routeFilter ? (
                    <button
                      type="button"
                      onClick={() => setRouteFilter("")}
                      aria-label="Clear filter"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-white"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  ) : (
                    <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono text-slate-400 bg-white/[0.06] border border-white/[0.1] rounded-full absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none">
                      /
                    </kbd>
                  )}
                </div>
              </div>

              {filteredRoutes.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400 border border-dashed border-white/[0.12] rounded-2xl relative z-10">
                  No matching route for &ldquo;{routeFilter}&rdquo;. Try{" "}
                  <button
                    type="button"
                    onClick={() => setRouteFilter("")}
                    className="text-blue-300 hover:underline font-medium"
                  >
                    clearing the filter
                  </button>
                  .
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 relative z-10">
                  {filteredRoutes.map((item) => (
                    <Link
                      key={item.path}
                      href={item.path}
                      prefetch={item.path.startsWith("/dashboard") ? false : undefined}
                      className="group flex items-start justify-between gap-3 p-3.5 rounded-xl bg-white/[0.02] border border-white/[0.07] hover:border-white/[0.15] hover:bg-white/[0.04] transition-all touch-manipulation"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-slate-100 group-hover:text-white truncate">
                          {item.title}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate mt-0.5">
                          {item.desc}
                        </div>
                        <div className="font-mono text-[10px] text-slate-400 mt-1">
                          {item.path}
                        </div>
                      </div>
                      <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-white transition-colors shrink-0 mt-0.5" />
                    </Link>
                  ))}
                </div>
              )}
            </LiquidGlass>
          </motion.div>
        </main>

        <PublicFooter />
      </div>
    </MotionConfig>
  );
}
