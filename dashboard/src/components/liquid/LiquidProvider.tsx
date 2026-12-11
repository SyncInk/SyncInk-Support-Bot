"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import {
  detectLiquidTier,
  liquidFilterRegistry,
  type LiquidFilterDescriptor,
  type LiquidTier,
} from "@/lib/liquid-optics";
import { AmbientAuroraBackground } from "@/components/AmbientAuroraBackground";
import { LiquidFloatingDock } from "@/components/liquid/LiquidFloatingDock";

export interface LiquidToastItem {
  id: string;
  message: string;
  tone?: "info" | "success" | "warning" | "error";
}

interface LiquidContextValue {
  tier: LiquidTier;
  reducedMotion: boolean;
  webglActive: boolean;
  disableSvgFilter: boolean;
  glassDebug: boolean;
  pushToast: (message: string, tone?: LiquidToastItem["tone"]) => void;
}

const LiquidContext = createContext<LiquidContextValue>({
  tier: 2,
  reducedMotion: false,
  webglActive: false,
  disableSvgFilter: false,
  glassDebug: false,
  pushToast: () => {},
});

export function useLiquid() {
  return useContext(LiquidContext);
}

/**
 * Local scope override used on `/lab/glass` to test Filter ON vs OFF,
 * Tier 2 (Safari/Firefox fallback), Tier 3 (solid reduced-transparency), and `?glassdebug=1`.
 */
export function LiquidScope({
  tier,
  disableSvgFilter,
  glassDebug,
  children,
}: {
  tier?: LiquidTier;
  disableSvgFilter?: boolean;
  glassDebug?: boolean;
  children: React.ReactNode;
}) {
  const parent = useContext(LiquidContext);
  const nextTier = tier ?? parent.tier;
  return (
    <LiquidContext.Provider
      value={{
        tier: nextTier,
        reducedMotion: parent.reducedMotion,
        webglActive: nextTier === 1,
        disableSvgFilter: disableSvgFilter ?? parent.disableSvgFilter,
        glassDebug: glassDebug ?? parent.glassDebug,
        pushToast: parent.pushToast,
      }}
    >
      {children}
    </LiquidContext.Provider>
  );
}

/**
 * Shared SVG Definitions Layer:
 * - Mounts AT MOST 6 active Tier-1 SVG optical refraction filters (`#lg-*`) at any moment
 * - Uses explicit pixel `<feImage width={w} height={h}>` inside `primitiveUnits="userSpaceOnUse"`
 *   so `<svg>` 0x0 container sizing never collapses displacement maps to 0x0
 * - 3-channel RGB chromatic dispersion (1 : 1.07 : 1.15 ratios) recombined cleanly with `screen`
 */
function LiquidSvgFilterDefs({ tier }: { tier: LiquidTier }) {
  const [filters, setFilters] = useState<LiquidFilterDescriptor[]>([]);

  useEffect(() => {
    if (tier !== 1) {
      setFilters([]);
      return;
    }

    const sync = () => {
      setFilters(liquidFilterRegistry.getActiveFilters());
    };
    const unsub = liquidFilterRegistry.subscribe(sync);
    sync();
    return unsub;
  }, [tier]);

  return (
    <svg
      aria-hidden="true"
      data-lg-filter-defs="true"
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        width: 0,
        height: 0,
        overflow: "hidden",
        pointerEvents: "none",
      }}
    >
      <defs>
        {filters.map((f) => {
          const base = f.pressed ? f.baseScale * 1.28 : f.baseScale;
          const sR = Math.round(base * 1.0);
          const sG = Math.round(base * 1.035);
          const sB = Math.round(base * 1.07);
          const pw = Math.max(1, Math.round(f.width));
          const ph = Math.max(1, Math.round(f.height));

          return (
            <filter
              key={f.id}
              id={f.id}
              x="0%"
              y="0%"
              width="100%"
              height="100%"
              filterUnits="objectBoundingBox"
              primitiveUnits="userSpaceOnUse"
              colorInterpolationFilters="sRGB"
            >
              <feImage
                href={f.displacementUrl}
                x={0}
                y={0}
                width={pw}
                height={ph}
                preserveAspectRatio="none"
                result="dispMap"
              />

              {/* Red Channel (1.00x) */}
              <feDisplacementMap
                in="SourceGraphic"
                in2="dispMap"
                scale={sR}
                xChannelSelector="R"
                yChannelSelector="G"
                result="dispR"
              />
              <feColorMatrix
                in="dispR"
                type="matrix"
                values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0"
                result="chanR"
              />

              {/* Green Channel (1.07x) */}
              <feDisplacementMap
                in="SourceGraphic"
                in2="dispMap"
                scale={sG}
                xChannelSelector="R"
                yChannelSelector="G"
                result="dispG"
              />
              <feColorMatrix
                in="dispG"
                type="matrix"
                values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0"
                result="chanG"
              />

              {/* Blue Channel (1.15x) */}
              <feDisplacementMap
                in="SourceGraphic"
                in2="dispMap"
                scale={sB}
                xChannelSelector="R"
                yChannelSelector="G"
                result="dispB"
              />
              <feColorMatrix
                in="dispB"
                type="matrix"
                values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0"
                result="chanB"
              />

              <feBlend in="chanR" in2="chanG" mode="screen" result="rgBlend" />
              <feBlend in="rgBlend" in2="chanB" mode="screen" />
            </filter>
          );
        })}
      </defs>
    </svg>
  );
}

const TOAST_TONE_BORDER: Record<NonNullable<LiquidToastItem["tone"]>, string> = {
  info: "border-[#ab83f4]/40 text-[#f4f6ff]",
  success: "border-emerald-400/45 text-emerald-100",
  warning: "border-amber-400/45 text-amber-100",
  error: "border-rose-400/45 text-rose-100",
};

export function LiquidProvider({ children }: { children: React.ReactNode }) {
  const [tier, setTier] = useState<LiquidTier>(2);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [toasts, setToasts] = useState<LiquidToastItem[]>([]);

  useEffect(() => {
    const syncTierAndMotion = () => {
      const rm = Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);
      setReducedMotion(rm);
      const detected = detectLiquidTier();
      setTier(detected);
      document.documentElement.setAttribute("data-lg-tier", String(detected));
    };

    syncTierAndMotion();

    const queries = [
      window.matchMedia?.("(prefers-reduced-motion: reduce)"),
      window.matchMedia?.("(prefers-reduced-transparency: reduce)"),
      window.matchMedia?.("(prefers-contrast: more)"),
    ].filter((q): q is MediaQueryList => Boolean(q));

    for (const mq of queries) {
      mq.addEventListener?.("change", syncTierAndMotion);
    }
    return () => {
      for (const mq of queries) {
        mq.removeEventListener?.("change", syncTierAndMotion);
      }
    };
  }, []);

  const pushToast = useCallback(
    (message: string, tone: LiquidToastItem["tone"] = "info") => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-2), { id, message, tone }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    []
  );

  return (
    <LiquidContext.Provider
      value={{
        tier,
        reducedMotion,
        webglActive: tier === 1,
        disableSvgFilter: false,
        glassDebug: false,
        pushToast,
      }}
    >
      {/* Layer 0: Parallax Architectural Grid + Optical Landmarks + Top Hero Accent (no purple wash) */}
      <AmbientAuroraBackground />

      {/* Viewport-gated SVG Filters (<= 6 active) */}
      <LiquidSvgFilterDefs tier={tier} />

      {/* Sibling Flow Content — zero intermediate stacking/backdrop-root wrapper */}
      {children}
      <LiquidFloatingDock />

      {/* Liquid Glass Toast Portal */}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="fixed top-20 right-4 z-[120] flex flex-col gap-2 pointer-events-none max-w-sm"
      >
        <AnimatePresence>
          {toasts.map((toast) => (
            <motion.div
              key={toast.id}
              initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: -12, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.95 }}
              transition={{ type: "spring", stiffness: 380, damping: 30, mass: 0.9 }}
              className={`pointer-events-auto liquid-glass-modal px-4 py-2.5 rounded-2xl flex items-center justify-between gap-3 text-xs font-medium shadow-elevated border ${
                TOAST_TONE_BORDER[toast.tone || "info"]
              }`}
            >
              <span className="lg-crisp-text">{toast.message}</span>
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))}
                className="p-1 rounded-full hover:bg-white/10 text-slate-300 hover:text-white transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </LiquidContext.Provider>
  );
}
