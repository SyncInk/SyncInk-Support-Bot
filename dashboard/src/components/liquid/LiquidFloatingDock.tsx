"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, GitCommit, Sparkles, Layers, UserPlus, ChevronDown, ChevronUp } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useLiquid } from "@/components/liquid/LiquidProvider";
import { liquidEngine } from "@/lib/liquid-physics";

const DOCK_ITEMS = [
  { id: "home", label: "Home", href: "/", icon: Home, accent: "text-blue-300" },
  { id: "updates", label: "Updates", href: "/updates", icon: GitCommit, accent: "text-cyan-300" },
  { id: "audia", label: "Audia AI", href: "/audia", icon: Sparkles, accent: "text-purple-300" },
  { id: "apply", label: "Apply", href: "/apply", icon: UserPlus, accent: "text-emerald-300" },
  { id: "console", label: "Console", href: "/dashboard", icon: Layers, accent: "text-sky-300" },
] as const;

function dockCapsulePath(x: number, y: number, w: number, h: number, sX = 1, sY = 1) {
  if (w < 4 || h < 4) return "";
  const dw = w * (sX - 1);
  const dh = h * (sY - 1);
  const px = x - dw * 0.5;
  const py = y - dh * 0.5;
  const pw = Math.max(4, w + dw);
  const ph = Math.max(4, h + dh);
  const r = Math.min(pw * 0.5, ph * 0.5);
  return `M ${(px + r).toFixed(2)} ${py.toFixed(2)} L ${(px + pw - r).toFixed(2)} ${py.toFixed(2)} A ${r.toFixed(2)} ${r.toFixed(2)} 0 0 1 ${(px + pw).toFixed(2)} ${(py + r).toFixed(2)} L ${(px + pw).toFixed(2)} ${(py + ph - r).toFixed(2)} A ${r.toFixed(2)} ${r.toFixed(2)} 0 0 1 ${(px + pw - r).toFixed(2)} ${(py + ph).toFixed(2)} L ${(px + r).toFixed(2)} ${(py + ph).toFixed(2)} A ${r.toFixed(2)} ${r.toFixed(2)} 0 0 1 ${px.toFixed(2)} ${(py + ph - r).toFixed(2)} L ${px.toFixed(2)} ${(py + r).toFixed(2)} A ${r.toFixed(2)} ${r.toFixed(2)} 0 0 1 ${(px + r).toFixed(2)} ${py.toFixed(2)} Z`;
}

function dockMeniscusBridge(
  ax: number,
  ay: number,
  aw: number,
  ah: number,
  bx: number,
  by: number,
  bw: number,
  bh: number,
  weight: number
) {
  if (weight <= 0.04) return "";
  let x1 = ax + aw;
  let y1 = ay;
  let h1 = ah;
  let x2 = bx;
  let y2 = by;
  let h2 = bh;
  if (bx < ax) {
    x1 = bx + bw;
    y1 = by;
    h1 = bh;
    x2 = ax;
    y2 = ay;
    h2 = ah;
  }
  const gap = x2 - x1;
  if (gap < -4 || gap > 68) return "";
  const startX = x1 - 4;
  const endX = x2 + 4;
  const midX = (startX + endX) * 0.5;
  const pinch = Math.min(0.36, Math.max(0.05, (gap / 68) * 0.34)) * Math.min(h1, h2);
  const top1 = y1 + 1.5;
  const top2 = y2 + 1.5;
  const bot1 = y1 + h1 - 1.5;
  const bot2 = y2 + h2 - 1.5;
  const topMid = (top1 + top2) * 0.5 + pinch * (1.2 - weight * 0.4);
  const botMid = (bot1 + bot2) * 0.5 - pinch * (1.2 - weight * 0.4);
  return `M ${startX.toFixed(1)} ${top1.toFixed(1)} C ${midX.toFixed(1)} ${topMid.toFixed(1)}, ${midX.toFixed(1)} ${topMid.toFixed(1)}, ${endX.toFixed(1)} ${top2.toFixed(1)} L ${endX.toFixed(1)} ${bot2.toFixed(1)} C ${midX.toFixed(1)} ${botMid.toFixed(1)}, ${midX.toFixed(1)} ${botMid.toFixed(1)}, ${startX.toFixed(1)} ${bot1.toFixed(1)} Z`;
}

let DOCK_PERSIST_BOX: { x: number; y: number; w: number; h: number } | null = null;

/**
 * Floating Liquid Glass Dock:
 * Smooth zero-cursor SVG meniscus liquid droplet gliding across active route anchors.
 */
export function LiquidFloatingDock() {
  const pathname = usePathname() || "/";
  const { reducedMotion } = useLiquid();
  const dockRimId = useId();

  const hideOnRoute =
    pathname.startsWith("/dashboard/security") ||
    pathname.startsWith("/dashboard/tickets") ||
    pathname.startsWith("/dashboard/admin") ||
    pathname === "/login";
  const [collapsed, setCollapsed] = useState(true);
  const dockRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const fillPathRef = useRef<SVGPathElement>(null);
  const rimPathRef = useRef<SVGPathElement>(null);
  const satPathRef = useRef<SVGPathElement>(null);
  const bridgePathRef = useRef<SVGPathElement>(null);
  const wakeRef = useRef<() => void>(() => {});

  const activeIndex = DOCK_ITEMS.findIndex((item) =>
    item.href === "/" ? pathname === "/" : pathname.startsWith(item.href)
  );

  useEffect(() => {
    const dock = dockRef.current;
    if (!dock || collapsed) return;

    let raf = 0;
    let lastTs = performance.now();

    const spring = {
      x: 0,
      y: 0,
      w: 0,
      h: 0,
      vx: 0,
      vy: 0,
      vw: 0,
      vh: 0,
      tailX: 0,
      tailY: 0,
      tailW: 0,
      tailH: 0,
      trailOp: 0,
      init: false,
    };

    const cachedBoxes: { x: number; y: number; w: number; h: number }[] = [];
    const measureDock = () => {
      for (let i = 0; i < DOCK_ITEMS.length; i++) {
        const el = itemRefs.current[i];
        if (!el) continue;
        cachedBoxes[i] = {
          x: el.offsetLeft,
          y: el.offsetTop,
          w: el.offsetWidth,
          h: el.offsetHeight,
        };
      }
    };
    measureDock();

    const tick = (now: number) => {
      const dt = Math.min(0.032, Math.max(0.004, (now - lastTs) * 0.001));
      lastTs = now;

      const primaryIdx = activeIndex >= 0 ? activeIndex : 0;
      const targetBox = cachedBoxes[primaryIdx] || null;
      if (!targetBox) {
        raf = 0;
        return;
      }

      if (!spring.init || reducedMotion) {
        const initBox = !reducedMotion && DOCK_PERSIST_BOX ? DOCK_PERSIST_BOX : targetBox;
        spring.x = initBox.x;
        spring.y = initBox.y;
        spring.w = initBox.w;
        spring.h = initBox.h;
        spring.tailX = initBox.x;
        spring.tailY = initBox.y;
        spring.tailW = initBox.w;
        spring.tailH = initBox.h;
        spring.vx = spring.vy = spring.vw = spring.vh = 0;
        spring.trailOp = 0;
        spring.init = true;
      } else {
        const k = 285;
        const c = 29;
        spring.vx += ((targetBox.x - spring.x) * k - spring.vx * c) * dt;
        spring.vy += ((targetBox.y - spring.y) * k - spring.vy * c) * dt;
        spring.vw += ((targetBox.w - spring.w) * (k * 1.15) - spring.vw * c) * dt;
        spring.vh += ((targetBox.h - spring.h) * (k * 1.15) - spring.vh * c) * dt;
        spring.x += spring.vx * dt;
        spring.y += spring.vy * dt;
        spring.w = Math.max(12, spring.w + spring.vw * dt);
        spring.h = Math.max(12, spring.h + spring.vh * dt);

        const tailFollow = 1 - Math.exp(-11 * dt);
        spring.tailX += (spring.x - spring.tailX) * tailFollow;
        spring.tailY += (spring.y - spring.tailY) * tailFollow;
        spring.tailW += (spring.w - spring.tailW) * tailFollow;
        spring.tailH += (spring.h - spring.tailH) * tailFollow;

        const sep = Math.hypot(spring.x - spring.tailX, spring.y - spring.tailY);
        const targetTrailOp = Math.min(1, sep / 22);
        spring.trailOp += (targetTrailOp - spring.trailOp) * (1 - Math.exp(-16 * dt));
      }

      DOCK_PERSIST_BOX = targetBox;

      const speed = Math.hypot(spring.vx, spring.vy);
      const sx = reducedMotion ? 1 : 1 + Math.min(0.18, Math.abs(spring.vx) / 2200);
      const sy = reducedMotion ? 1 : Math.max(0.88, 1 - Math.min(0.12, speed / 2800));
      const dMain = dockCapsulePath(spring.x, spring.y, spring.w, spring.h, sx, sy);

      if (fillPathRef.current) {
        fillPathRef.current.setAttribute("d", dMain);
        fillPathRef.current.style.opacity = activeIndex >= 0 ? "1" : "0";
      }
      if (rimPathRef.current) {
        rimPathRef.current.setAttribute("d", dMain);
        rimPathRef.current.style.opacity = activeIndex >= 0 ? "1" : "0";
      }

      if (satPathRef.current && bridgePathRef.current) {
        if (!reducedMotion && spring.trailOp > 0.04 && activeIndex >= 0) {
          satPathRef.current.setAttribute(
            "d",
            dockCapsulePath(spring.tailX, spring.tailY, spring.tailW, spring.tailH, 0.95, 0.92)
          );
          satPathRef.current.style.opacity = (spring.trailOp * 0.42).toFixed(3);
          bridgePathRef.current.setAttribute(
            "d",
            dockMeniscusBridge(
              spring.x,
              spring.y,
              spring.w,
              spring.h,
              spring.tailX,
              spring.tailY,
              spring.tailW,
              spring.tailH,
              spring.trailOp
            )
          );
          bridgePathRef.current.style.opacity = (spring.trailOp * 0.58).toFixed(3);
        } else {
          satPathRef.current.style.opacity = "0";
          bridgePathRef.current.style.opacity = "0";
        }
      }

      const delta =
        Math.abs(targetBox.x - spring.x) +
        Math.abs(targetBox.w - spring.w) +
        Math.abs(spring.vx) +
        spring.trailOp * 6;
      if (!reducedMotion && (delta > 0.25 || spring.trailOp > 0.04)) {
        raf = requestAnimationFrame(tick);
      } else {
        raf = 0;
      }
    };

    const wake = () => {
      if (!raf) {
        lastTs = performance.now();
        raf = requestAnimationFrame(tick);
      }
    };
    wakeRef.current = wake;

    wake();

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(() => {
        measureDock();
        wake();
      });
      ro.observe(dock);
    }

    const onResize = () => {
      measureDock();
      wake();
    };

    window.addEventListener("resize", onResize, { passive: true });
    return () => {
      if (raf) cancelAnimationFrame(raf);
      ro?.disconnect();
      window.removeEventListener("resize", onResize);
    };
  }, [activeIndex, reducedMotion, collapsed]);

  return hideOnRoute ? null : (
    <div
      className={`fixed bottom-4 z-40 pointer-events-none max-w-[calc(100vw-24px)] ${
        collapsed ? "right-4" : "left-1/2 -translate-x-1/2"
      }`}
    >
      <AnimatePresence mode="wait">
        {collapsed ? (
          <motion.button
            key="dock-pill-min"
            type="button"
            initial={{ opacity: 0, y: 12, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.92 }}
            onClick={() => setCollapsed(false)}
            aria-label="Expand Liquid Dock"
            className="pointer-events-auto liquid-glass liquid-glass-capsule px-3.5 py-1.5 rounded-full text-[11px] font-medium text-slate-200 hover:text-white flex items-center gap-1.5 shadow-elevated touch-manipulation"
          >
            <ChevronUp className="w-3.5 h-3.5 text-blue-400" />
            <span>Dock</span>
          </motion.button>
        ) : (
          <motion.div
            key="dock-expanded"
            ref={dockRef}
            initial={{ opacity: 0, y: 18, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.95 }}
            transition={{ type: "spring", stiffness: 320, damping: 26 }}
            className="pointer-events-auto liquid-glass liquid-glass-capsule lg-chromatic px-2.5 py-1.5 rounded-full flex items-center gap-1 shadow-elevated relative"
          >
            <svg
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 w-full h-full z-0 overflow-visible"
            >
              <defs>
                <linearGradient id={dockRimId} x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="rgba(255,255,255,0.42)" />
                  <stop offset="55%" stopColor="rgba(165,200,255,0.12)" />
                  <stop offset="100%" stopColor="rgba(255,255,255,0.06)" />
                </linearGradient>
              </defs>
              <path ref={bridgePathRef} fill="rgba(255, 255, 255, 0.14)" style={{ opacity: 0 }} />
              <path ref={satPathRef} fill="rgba(255, 255, 255, 0.14)" style={{ opacity: 0 }} />
              <path ref={fillPathRef} fill="rgba(255, 255, 255, 0.16)" style={{ opacity: 0 }} />
              <path
                ref={rimPathRef}
                fill="none"
                stroke={`url(#${dockRimId})`}
                strokeWidth="1"
                style={{ opacity: 0 }}
              />
            </svg>

            {DOCK_ITEMS.map((item, idx) => {
              const Icon = item.icon;
              const isActive = idx === activeIndex;
              return (
                <Link
                  key={item.id}
                  ref={(el) => {
                    itemRefs.current[idx] = el;
                  }}
                  href={item.href}
                  prefetch={item.href.startsWith("/dashboard") ? false : undefined}
                  onPointerDown={(e) =>
                    liquidEngine.emitImpulse({ x: e.clientX, y: e.clientY, strength: 0.85, radius: 130 })
                  }
                  aria-label={item.label}
                  className={`relative z-10 flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full text-xs font-medium transition-colors touch-manipulation active:scale-[0.96] ${
                    isActive ? "text-white font-semibold" : "text-slate-300 hover:text-white"
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${isActive ? item.accent : "text-slate-400"}`} />
                  <span className="hidden sm:inline">{item.label}</span>
                </Link>
              );
            })}

            <div className="w-px h-4 bg-white/[0.12] mx-0.5 relative z-10" />

            <button
              type="button"
              onClick={() => setCollapsed(true)}
              aria-label="Minimize Liquid Dock"
              className="relative z-10 p-1.5 rounded-full text-slate-400 hover:text-white hover:bg-white/[0.08] transition-colors touch-manipulation"
            >
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
