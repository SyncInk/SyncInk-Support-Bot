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

/**
 * Floating Liquid Glass Dock:
 * Parabolic cursor magnification, neighbor fluid displacement, and a 60fps
 * spring-coupled analytical SVG meniscus membrane linking active and hovered items.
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
  const [collapsed, setCollapsed] = useState(false);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const hoveredIdRef = useRef<string | null>(null);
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
    hoveredIdRef.current = hoveredId;
    wakeRef.current();
  }, [hoveredId]);

  useEffect(() => {
    const dock = dockRef.current;
    if (!dock || collapsed) return;

    let pointerX = -9999;
    let pointerActive = false;
    let raf = 0;
    let lastTs = performance.now();

    const scaleCurrent = new Array(DOCK_ITEMS.length).fill(1);
    const shiftCurrent = new Array(DOCK_ITEMS.length).fill(0);

    const spring = {
      x: 0,
      y: 0,
      w: 0,
      h: 0,
      vx: 0,
      vy: 0,
      vw: 0,
      vh: 0,
      satX: 0,
      satY: 0,
      satW: 0,
      satH: 0,
      satOp: 0,
      init: false,
    };

    const anchorBox = (idx: number) => {
      const el = itemRefs.current[idx];
      if (!el) return null;
      return {
        x: el.offsetLeft + shiftCurrent[idx],
        y: el.offsetTop - (scaleCurrent[idx] - 1) * 18,
        w: el.offsetWidth,
        h: el.offsetHeight,
      };
    };

    const tick = (now: number) => {
      const dt = Math.min(0.032, Math.max(0.004, (now - lastTs) * 0.001));
      lastTs = now;
      let dirty = false;

      // 1. Parabolic magnification + horizontal fluid neighbor separation
      for (let i = 0; i < DOCK_ITEMS.length; i++) {
        const el = itemRefs.current[i];
        if (!el) continue;

        let targetScale = 1;
        let targetShift = 0;
        if (pointerActive && !reducedMotion) {
          const rect = el.getBoundingClientRect();
          const cx = rect.left + rect.width * 0.5 - shiftCurrent[i];
          const dist = pointerX - cx;
          const absDist = Math.abs(dist);
          const influence = 110;
          if (absDist < influence) {
            const p = Math.cos((absDist / influence) * (Math.PI * 0.5));
            targetScale = 1 + p * 0.22;
            targetShift = -Math.sign(dist) * p * (1 - p) * 14;
          }
        }

        const ds = targetScale - scaleCurrent[i];
        const dx = targetShift - shiftCurrent[i];
        scaleCurrent[i] += ds * (reducedMotion ? 1 : 0.22);
        shiftCurrent[i] += dx * (reducedMotion ? 1 : 0.22);

        if (!reducedMotion && (Math.abs(ds) > 0.002 || Math.abs(dx) > 0.04)) dirty = true;

        const liftY = -(scaleCurrent[i] - 1) * 18;
        el.style.transform = `translate3d(${shiftCurrent[i].toFixed(2)}px, ${liftY.toFixed(2)}px, 0) scale(${scaleCurrent[i].toFixed(4)})`;
      }

      // 2. Spring-coupled active SVG bead + hovered meniscus neck bridge
      const primaryIdx = activeIndex >= 0 ? activeIndex : 0;
      const targetBox = anchorBox(primaryIdx);
      if (targetBox) {
        if (!spring.init || reducedMotion) {
          spring.x = targetBox.x;
          spring.y = targetBox.y;
          spring.w = targetBox.w;
          spring.h = targetBox.h;
          spring.vx = spring.vy = spring.vw = spring.vh = 0;
          spring.init = true;
        } else {
          const k = 260;
          const c = 30;
          spring.vx += ((targetBox.x - spring.x) * k - spring.vx * c) * dt;
          spring.vy += ((targetBox.y - spring.y) * k - spring.vy * c) * dt;
          spring.vw += ((targetBox.w - spring.w) * (k * 1.15) - spring.vw * c) * dt;
          spring.vh += ((targetBox.h - spring.h) * (k * 1.15) - spring.vh * c) * dt;
          spring.x += spring.vx * dt;
          spring.y += spring.vy * dt;
          spring.w = Math.max(12, spring.w + spring.vw * dt);
          spring.h = Math.max(12, spring.h + spring.vh * dt);
        }

        const speed = Math.hypot(spring.vx, spring.vy);
        const sx = reducedMotion ? 1 : 1 + Math.min(0.06, Math.abs(spring.vx) / 3600);
        const sy = reducedMotion ? 1 : Math.max(0.95, 1 - Math.min(0.04, speed / 4800));
        const dMain = dockCapsulePath(spring.x, spring.y, spring.w, spring.h, sx, sy);

        if (fillPathRef.current) {
          fillPathRef.current.setAttribute("d", dMain);
          fillPathRef.current.style.opacity = activeIndex >= 0 ? "1" : "0";
        }
        if (rimPathRef.current) {
          rimPathRef.current.setAttribute("d", dMain);
          rimPathRef.current.style.opacity = activeIndex >= 0 ? "1" : "0";
        }

        const hovIdx = hoveredIdRef.current
          ? DOCK_ITEMS.findIndex((d) => d.id === hoveredIdRef.current)
          : -1;
        const hovBox = hovIdx >= 0 && hovIdx !== primaryIdx ? anchorBox(hovIdx) : null;
        if (hovBox && !reducedMotion) {
          if (spring.satOp < 0.04) {
            spring.satX = hovBox.x;
            spring.satY = hovBox.y;
            spring.satW = hovBox.w;
            spring.satH = hovBox.h;
          }
          const lerp = 1 - Math.exp(-20 * dt);
          spring.satX += (hovBox.x - spring.satX) * lerp;
          spring.satY += (hovBox.y - spring.satY) * lerp;
          spring.satW += (hovBox.w - spring.satW) * lerp;
          spring.satH += (hovBox.h - spring.satH) * lerp;
          spring.satOp += (1 - spring.satOp) * lerp;
        } else {
          spring.satOp += (0 - spring.satOp) * Math.min(1, 14 * dt);
        }

        if (satPathRef.current && bridgePathRef.current) {
          if (spring.satOp > 0.02) {
            satPathRef.current.setAttribute(
              "d",
              dockCapsulePath(spring.satX, spring.satY, spring.satW, spring.satH)
            );
            satPathRef.current.style.opacity = (spring.satOp * 0.55).toFixed(3);
            bridgePathRef.current.setAttribute(
              "d",
              dockMeniscusBridge(
                spring.x,
                spring.y,
                spring.w,
                spring.h,
                spring.satX,
                spring.satY,
                spring.satW,
                spring.satH,
                spring.satOp
              )
            );
            bridgePathRef.current.style.opacity = (spring.satOp * 0.65).toFixed(3);
          } else {
            satPathRef.current.style.opacity = "0";
            bridgePathRef.current.style.opacity = "0";
          }
        }

        const delta =
          Math.abs(targetBox.x - spring.x) +
          Math.abs(targetBox.w - spring.w) +
          Math.abs(spring.vx) +
          spring.satOp * 5;
        if (!reducedMotion && (delta > 0.25 || pointerActive || spring.satOp > 0.03)) {
          dirty = true;
        }
      }

      if (dirty) {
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

    const onMove = (e: PointerEvent) => {
      const rect = dock.getBoundingClientRect();
      if (
        e.clientX >= rect.left - 24 &&
        e.clientX <= rect.right + 24 &&
        e.clientY >= rect.top - 28 &&
        e.clientY <= rect.bottom + 24
      ) {
        pointerX = e.clientX;
        pointerActive = true;
      } else {
        pointerActive = false;
      }
      wake();
    };

    const onLeave = () => {
      pointerActive = false;
      wake();
    };

    wake();
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("resize", wake, { passive: true });
    dock.addEventListener("pointerleave", onLeave, { passive: true });

    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("resize", wake);
      dock.removeEventListener("pointerleave", onLeave);
    };
  }, [activeIndex, reducedMotion, collapsed]);

  return hideOnRoute ? null : (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 pointer-events-none max-w-[calc(100vw-24px)]">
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
                  <stop offset="0%" stopColor="rgba(255,255,255,0.34)" />
                  <stop offset="55%" stopColor="rgba(165,200,255,0.10)" />
                  <stop offset="100%" stopColor="rgba(255,255,255,0.06)" />
                </linearGradient>
              </defs>
              <path ref={bridgePathRef} fill="rgba(88, 101, 242, 0.34)" style={{ opacity: 0 }} />
              <path ref={satPathRef} fill="rgba(255, 255, 255, 0.085)" style={{ opacity: 0 }} />
              <path ref={fillPathRef} fill="rgba(88, 101, 242, 0.38)" style={{ opacity: 0 }} />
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
              const isHovered = hoveredId === item.id;
              return (
                <Link
                  key={item.id}
                  ref={(el) => {
                    itemRefs.current[idx] = el;
                  }}
                  href={item.href}
                  prefetch={item.href.startsWith("/dashboard") ? false : undefined}
                  onPointerEnter={() => {
                    const box = itemRefs.current[idx];
                    if (box && dockRef.current) {
                      setHoveredId(item.id);
                    }
                  }}
                  onPointerLeave={() => setHoveredId((prev) => (prev === item.id ? null : prev))}
                  onPointerDown={(e) =>
                    liquidEngine.emitImpulse({ x: e.clientX, y: e.clientY, strength: 0.85, radius: 130 })
                  }
                  aria-label={item.label}
                  className={`relative z-10 flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full text-xs font-medium transition-colors touch-manipulation ${
                    isActive ? "text-white" : "text-slate-300 hover:text-white"
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${isActive || isHovered ? item.accent : "text-slate-400"}`} />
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
