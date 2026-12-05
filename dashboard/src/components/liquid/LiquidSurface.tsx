"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { liquidEngine, type LiquidBodyRuntime } from "@/lib/liquid-physics";
import { useLiquid } from "@/components/liquid/LiquidProvider";
import { transition } from "@/lib/motion-tokens";

export type LiquidVariant =
  | "surface"
  | "elevated"
  | "capsule"
  | "panel"
  | "modal"
  | "pill"
  | "subtle";

export type LiquidAccent = "neutral" | "blue" | "cyan" | "purple" | "emerald" | "amber" | "red";

const ACCENT_TINT: Record<LiquidAccent, string> = {
  neutral: "rgba(255, 255, 255, 0.09)",
  blue: "rgba(88, 101, 242, 0.22)",
  cyan: "rgba(6, 182, 212, 0.22)",
  purple: "rgba(139, 92, 246, 0.24)",
  emerald: "rgba(16, 185, 129, 0.22)",
  amber: "rgba(245, 158, 11, 0.22)",
  red: "rgba(239, 68, 68, 0.22)",
};

const VARIANT_CLASSES: Record<LiquidVariant, string> = {
  surface: "liquid-glass liquid-glass-surface rounded-xl",
  elevated: "liquid-glass liquid-glass-elevated rounded-2xl",
  capsule: "liquid-glass liquid-glass-capsule rounded-full",
  panel: "liquid-glass liquid-glass-panel rounded-2xl",
  modal: "liquid-glass liquid-glass-modal rounded-2xl",
  pill: "liquid-glass liquid-glass-pill rounded-full",
  subtle: "liquid-glass liquid-glass-subtle rounded-lg",
};

interface LiquidGlassProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: LiquidVariant;
  accent?: LiquidAccent;
  /** Group ID for neighbor surface-tension and collision interactions */
  physicsGroup?: string;
  /** Enable spring elastic deformation & collision physics */
  physics?: boolean;
  /** Allow dragging this glass card across a showcase stage to merge & collide */
  draggable?: boolean;
  /** Maximum drag displacement in px when draggable */
  maxShift?: number;
  /** Rendering layer preference (WebGL2 optical canvas vs CSS glass chrome) */
  renderBackend?: "webgl" | "css";
  /** Cursor/touch magnetic attraction strength (0 = disabled) */
  magnetic?: number;
  /** Enable tactile ripple overlay on click/tap */
  ripple?: boolean;
  /** Enable delicate chromatic edge refraction */
  chromatic?: boolean;
  as?: "div" | "section" | "article" | "aside" | "nav" | "header" | "footer";
}

export const LiquidGlass = React.forwardRef<HTMLElement, LiquidGlassProps>(function LiquidGlass(
  {
    variant = "surface",
    accent = "neutral",
    physicsGroup,
    physics = true,
    draggable = false,
    maxShift,
    renderBackend,
    magnetic = 0.14,
    ripple = true,
    chromatic = true,
    as = "div",
    className = "",
    style,
    children,
    onPointerEnter,
    onPointerLeave,
    onPointerDown,
    onPointerUp,
    ...rest
  },
  forwardedRef
) {
  const autoId = useId();
  const localRef = useRef<HTMLElement | null>(null);
  const { reducedMotion } = useLiquid();
  const effectiveBackend = renderBackend ?? (draggable ? "webgl" : "css");

  const setRefs = (node: HTMLElement | null) => {
    localRef.current = node;
    if (typeof forwardedRef === "function") forwardedRef(node);
    else if (forwardedRef) (forwardedRef as React.MutableRefObject<HTMLElement | null>).current = node;
  };

  useEffect(() => {
    const el = localRef.current;
    if (!el || !physics || reducedMotion) return;

    return liquidEngine.registerBody({
      id: `lg-${autoId}`,
      element: el,
      group: physicsGroup,
      renderBackend: effectiveBackend,
      draggable,
      magnetic: magnetic > 0,
      magneticStrength: magnetic,
      elastic: draggable,
      collision: Boolean(physicsGroup && draggable),
      surfaceTension: physicsGroup && draggable ? 0.36 : 0,
      maxShift: maxShift ?? (draggable ? 88 : 0),
    });
  }, [autoId, physics, physicsGroup, draggable, maxShift, effectiveBackend, magnetic, reducedMotion]);

  const handleEnter = (e: React.PointerEvent<HTMLDivElement>) => {
    if (physics && !reducedMotion) {
      liquidEngine.setBodyState(`lg-${autoId}`, { hovered: true });
    }
    onPointerEnter?.(e);
  };

  const handleLeave = (e: React.PointerEvent<HTMLDivElement>) => {
    if (physics && !reducedMotion) {
      liquidEngine.setBodyState(`lg-${autoId}`, { hovered: false, pressed: false });
    }
    onPointerLeave?.(e);
  };

  const handleDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = localRef.current;
    if (el && ripple && !reducedMotion) {
      const rect = el.getBoundingClientRect();
      const rx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 100;
      const ry = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 100;
      if (physics) {
        liquidEngine.setBodyState(`lg-${autoId}`, {
          pressed: true,
          lastRippleAt: performance.now(),
          lastRippleX: rx,
          lastRippleY: ry,
          rippleStrength: 1,
        });
      }
      liquidEngine.emitImpulse({
        x: e.clientX,
        y: e.clientY,
        strength: 0.75,
        radius: 140,
      });
    }
    onPointerDown?.(e);
  };

  const handleUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (physics && !reducedMotion) {
      liquidEngine.setBodyState(`lg-${autoId}`, { pressed: false });
    }
    onPointerUp?.(e);
  };

  const Comp = as as any;

  return (
    <Comp
      ref={setRefs}
      onPointerEnter={handleEnter}
      onPointerLeave={handleLeave}
      onPointerDown={handleDown}
      onPointerUp={handleUp}
      className={`${VARIANT_CLASSES[variant]} ${physics && draggable && !reducedMotion ? "lg-physics-active touch-pan-y" : ""} ${
        chromatic ? "lg-chromatic" : ""
      } ${className}`}
      style={
        {
          "--lg-accent": ACCENT_TINT[accent],
          ...style,
        } as React.CSSProperties
      }
      {...rest}
    >
      {children}
    </Comp>
  );
});

/* ═══════════════════════════════════════════════════════════════════════
   LIQUID BUTTON — Physical Spring Action Pill / Control
   ═══════════════════════════════════════════════════════════════════════ */

export type LiquidButtonTone =
  | "primary"
  | "glass"
  | "cyan"
  | "purple"
  | "emerald"
  | "amber"
  | "danger"
  | "ghost";

const BUTTON_TONE_CLASSES: Record<LiquidButtonTone, string> = {
  primary: "liquid-glass-btn liquid-btn-primary text-white",
  glass: "liquid-glass-btn liquid-btn-glass text-slate-100",
  cyan: "liquid-glass-btn liquid-btn-cyan text-white",
  purple: "liquid-glass-btn liquid-btn-purple text-white",
  emerald: "liquid-glass-btn liquid-btn-emerald text-emerald-100",
  amber: "liquid-glass-btn liquid-btn-amber text-amber-100",
  danger: "liquid-glass-btn liquid-btn-danger text-red-100",
  ghost: "liquid-glass-btn liquid-btn-ghost text-slate-300 hover:text-white",
};

interface LiquidButtonBaseProps {
  tone?: LiquidButtonTone;
  physicsGroup?: string;
  magnetic?: number;
  className?: string;
  children: React.ReactNode;
}

type LiquidButtonAsButton = LiquidButtonBaseProps &
  Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, keyof LiquidButtonBaseProps> & {
    href?: undefined;
    external?: undefined;
  };

type LiquidButtonAsLink = LiquidButtonBaseProps &
  Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, keyof LiquidButtonBaseProps> & {
    href: string;
    external?: boolean;
  };

export type LiquidButtonProps = LiquidButtonAsButton | LiquidButtonAsLink;

export function LiquidButton({
  tone = "glass",
  physicsGroup,
  magnetic = 0.18,
  className = "",
  children,
  ...props
}: LiquidButtonProps) {
  const autoId = useId();
  const elRef = useRef<HTMLElement | null>(null);
  const { reducedMotion } = useLiquid();

  useEffect(() => {
    const el = elRef.current;
    if (!el || reducedMotion) return;

    return liquidEngine.registerBody({
      id: `lbtn-${autoId}`,
      element: el,
      group: physicsGroup,
      renderBackend: "css",
      draggable: false,
      collision: false,
      elastic: false,
      magnetic: false,
      maxShift: 0,
    });
  }, [autoId, physicsGroup, magnetic, reducedMotion]);

  const commonHandlers = {
    onPointerEnter: () => {
      if (!reducedMotion) liquidEngine.setBodyState(`lbtn-${autoId}`, { hovered: true });
    },
    onPointerLeave: () => {
      if (!reducedMotion) liquidEngine.setBodyState(`lbtn-${autoId}`, { hovered: false, pressed: false });
    },
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
      if (reducedMotion || !elRef.current) return;
      const rect = elRef.current.getBoundingClientRect();
      const rx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 100;
      const ry = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 100;
      elRef.current.style.setProperty("--lg-ripple-x", `${rx.toFixed(1)}%`);
      elRef.current.style.setProperty("--lg-ripple-y", `${ry.toFixed(1)}%`);
      elRef.current.classList.remove("lg-rippling");
      requestAnimationFrame(() => elRef.current?.classList.add("lg-rippling"));
      liquidEngine.setBodyState(`lbtn-${autoId}`, {
        pressed: true,
        lastRippleAt: performance.now(),
        lastRippleX: rx,
        lastRippleY: ry,
        rippleStrength: 1.0,
      });
      liquidEngine.emitImpulse({
        x: e.clientX,
        y: e.clientY,
        strength: 0.78,
        radius: 120,
      });
    },
    onPointerUp: () => {
      if (!reducedMotion) liquidEngine.setBodyState(`lbtn-${autoId}`, { pressed: false });
    },
  };

  const composedClass = `${BUTTON_TONE_CLASSES[tone]} touch-manipulation ${className}`;

  if ("href" in props && props.href) {
    const {
      href,
      external,
      onPointerEnter,
      onPointerLeave,
      onPointerDown,
      onPointerUp,
      ...anchorRest
    } = props as LiquidButtonAsLink;

    const anchorEvents = {
      onPointerEnter: (e: React.PointerEvent<HTMLAnchorElement>) => {
        commonHandlers.onPointerEnter();
        onPointerEnter?.(e);
      },
      onPointerLeave: (e: React.PointerEvent<HTMLAnchorElement>) => {
        commonHandlers.onPointerLeave();
        onPointerLeave?.(e);
      },
      onPointerDown: (e: React.PointerEvent<HTMLAnchorElement>) => {
        commonHandlers.onPointerDown(e);
        onPointerDown?.(e);
      },
      onPointerUp: (e: React.PointerEvent<HTMLAnchorElement>) => {
        commonHandlers.onPointerUp();
        onPointerUp?.(e);
      },
    };

    const isApiHref = href.startsWith("/api/");
    const shouldDisablePrefetch = isApiHref || href.startsWith("/dashboard");

    if (external || isApiHref) {
      return (
        <a
          ref={elRef as React.RefObject<HTMLAnchorElement>}
          href={href}
          {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
          className={composedClass}
          {...anchorRest}
          {...anchorEvents}
        >
          <span className="relative z-10 inline-flex items-center justify-center gap-2">{children}</span>
        </a>
      );
    }
    return (
      <Link
        ref={elRef as React.RefObject<HTMLAnchorElement>}
        href={href}
        prefetch={shouldDisablePrefetch ? false : undefined}
        className={composedClass}
        {...anchorRest}
        {...anchorEvents}
      >
        <span className="relative z-10 inline-flex items-center justify-center gap-2">{children}</span>
      </Link>
    );
  }

  const {
    type,
    onPointerEnter,
    onPointerLeave,
    onPointerDown,
    onPointerUp,
    ...buttonRest
  } = props as LiquidButtonAsButton;
  return (
    <button
      ref={elRef as React.RefObject<HTMLButtonElement>}
      type={type || "button"}
      className={composedClass}
      {...buttonRest}
      onPointerEnter={(e) => {
        commonHandlers.onPointerEnter();
        onPointerEnter?.(e);
      }}
      onPointerLeave={(e) => {
        commonHandlers.onPointerLeave();
        onPointerLeave?.(e);
      }}
      onPointerDown={(e) => {
        commonHandlers.onPointerDown(e);
        onPointerDown?.(e);
      }}
      onPointerUp={(e) => {
        commonHandlers.onPointerUp();
        onPointerUp?.(e);
      }}
    >
      <span className="relative z-10 inline-flex items-center justify-center gap-2">{children}</span>
    </button>
  );
}

/* ═══════════════════════════════════════════════════════════════════════
   LIQUID CLUSTER — True SVG Metaball Surface-Tension & Collision Pill Group
   ═══════════════════════════════════════════════════════════════════════
   Renders a physical SVG-filtered fluid membrane layer underneath sharp labels.
   When a user moves their pointer/finger or switches active tabs, the active
   liquid capsule oozes out, grows a surface-tension meniscus neck with nearby
   capsules, displaces neighbors slightly, ripples on contact, and settles
   into its new resting shape seamlessly at 60fps.
   ═══════════════════════════════════════════════════════════════════════ */

const CLUSTER_PERSIST_CACHE = new Map<
  string,
  { x: number; y: number; w: number; h: number; cw: number }
>();

export interface LiquidClusterItemDef {
  id: string;
  label: React.ReactNode;
  href?: string;
  accent?: "blue" | "purple" | "cyan" | "emerald" | "amber" | "neutral";
  onClick?: () => void;
  ariaLabel?: string;
}

interface LiquidClusterProps {
  items: LiquidClusterItemDef[];
  activeId: string;
  onSelect?: (id: string) => void;
  className?: string;
  itemClassName?: string;
  pillTint?: string;
  roundedClass?: string;
  scrollable?: boolean;
  verticalOnDesktop?: boolean;
  persistKey?: string;
}

export function LiquidCluster({
  items,
  activeId,
  onSelect,
  className = "",
  itemClassName = "",
  pillTint = "rgba(255, 255, 255, 0.16)",
  roundedClass = "rounded-full",
  scrollable = false,
  verticalOnDesktop = false,
  persistKey,
}: LiquidClusterProps) {
  const rimGradId = useId();
  const fillGradId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Record<string, HTMLElement | null>>({});
  const fillPathRef = useRef<SVGPathElement>(null);
  const rimPathRef = useRef<SVGPathElement>(null);
  const satPathRef = useRef<SVGPathElement>(null);
  const bridgePathRef = useRef<SVGPathElement>(null);
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const itemsKey = items.map((i) => i.id).join("|");
  const { reducedMotion } = useLiquid();

  // Cached local layout coordinates relative to trackRef (zero per-frame getBoundingClientRect!)
  const boxCacheRef = useRef<Map<string, { x: number; y: number; w: number; h: number }>>(new Map());

  // Damped two-body liquid droplet spring state (lead bead + trailing meniscus neck)
  const springState = useRef({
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
    initialized: false,
    raf: 0 as number,
    lastTs: 0,
    wake: null as null | (() => void),
  });

  const activeIdRef = useRef(activeId);
  activeIdRef.current = activeId;

  useEffect(() => {
    const st = springState.current;
    const container = containerRef.current;
    if (scrollable && activeId && container && container.scrollWidth > container.clientWidth) {
      const box = boxCacheRef.current.get(activeId);
      if (box) {
        const targetScrollLeft = Math.max(
          0,
          Math.min(
            container.scrollWidth - container.clientWidth,
            box.x - container.clientWidth * 0.5 + box.w * 0.5
          )
        );
        container.scrollTo?.({
          left: targetScrollLeft,
          behavior: reducedMotion ? "auto" : "smooth",
        });
      }
    }
    st.wake?.();
  }, [activeId, scrollable, reducedMotion]);

  useEffect(() => {
    const st = springState.current;
    const container = containerRef.current;
    const track = trackRef.current;
    if (!container || !track) return;

    const measureAll = () => {
      const nextMap = new Map<string, { x: number; y: number; w: number; h: number }>();
      for (const item of itemsRef.current) {
        const node = itemRefs.current[item.id];
        if (!node) continue;
        // Compute offset coordinates relative directly to trackRef
        let ox = node.offsetLeft;
        let oy = node.offsetTop;
        let op = node.offsetParent as HTMLElement | null;
        while (op && op !== track && track.contains(op)) {
          ox += op.offsetLeft;
          oy += op.offsetTop;
          op = op.offsetParent as HTMLElement | null;
        }
        nextMap.set(item.id, {
          x: ox,
          y: oy,
          w: node.offsetWidth,
          h: node.offsetHeight,
        });
      }
      boxCacheRef.current = nextMap;
    };

    measureAll();
    const settleTimer = window.setTimeout(() => {
      measureAll();
      st.wake?.();
    }, 60);

    const capsulePath = (x: number, y: number, w: number, h: number, sX = 1, sY = 1) => {
      if (w < 4 || h < 4) return "";
      const dw = w * (sX - 1);
      const dh = h * (sY - 1);
      const px = x - dw * 0.5;
      const py = y - dh * 0.5;
      const pw = Math.max(4, w + dw);
      const ph = Math.max(4, h + dh);
      const r = roundedClass.includes("full")
        ? Math.min(pw * 0.5, ph * 0.5)
        : Math.min(12, pw * 0.5, ph * 0.5);
      return `M ${(px + r).toFixed(2)} ${py.toFixed(2)} L ${(px + pw - r).toFixed(2)} ${py.toFixed(2)} A ${r.toFixed(2)} ${r.toFixed(2)} 0 0 1 ${(px + pw).toFixed(2)} ${(py + r).toFixed(2)} L ${(px + pw).toFixed(2)} ${(py + ph - r).toFixed(2)} A ${r.toFixed(2)} ${r.toFixed(2)} 0 0 1 ${(px + pw - r).toFixed(2)} ${(py + ph).toFixed(2)} L ${(px + r).toFixed(2)} ${(py + ph).toFixed(2)} A ${r.toFixed(2)} ${r.toFixed(2)} 0 0 1 ${px.toFixed(2)} ${(py + ph - r).toFixed(2)} L ${px.toFixed(2)} ${(py + r).toFixed(2)} A ${r.toFixed(2)} ${r.toFixed(2)} 0 0 1 ${(px + r).toFixed(2)} ${py.toFixed(2)} Z`;
    };

    const meniscusBridgePath = (
      ax: number,
      ay: number,
      aw: number,
      ah: number,
      bx: number,
      by: number,
      bw: number,
      bh: number,
      weight: number
    ) => {
      if (weight <= 0.04) return "";
      if (Math.abs(ay + ah * 0.5 - (by + bh * 0.5)) > Math.max(ah, bh) * 0.72) return "";
      const aLeft = ax;
      const aRight = ax + aw;
      const bLeft = bx;
      const bRight = bx + bw;

      let x1 = aRight;
      let y1 = ay;
      let h1 = ah;
      let x2 = bLeft;
      let y2 = by;
      let h2 = bh;

      if (bLeft < aLeft) {
        x1 = bRight;
        y1 = by;
        h1 = bh;
        x2 = aLeft;
        y2 = ay;
        h2 = ah;
      }

      const gap = x2 - x1;
      if (gap < -10 || gap > 140) return "";

      const startX = x1 - 6;
      const endX = x2 + 6;
      const midX = (startX + endX) * 0.5;
      const waistPinch = Math.min(0.4, Math.max(0.08, (gap / 140) * 0.36)) * Math.min(h1, h2);
      const top1 = y1 + 2;
      const top2 = y2 + 2;
      const bot1 = y1 + h1 - 2;
      const bot2 = y2 + h2 - 2;
      const topMid = (top1 + top2) * 0.5 + waistPinch * (1.25 - weight * 0.45);
      const botMid = (bot1 + bot2) * 0.5 - waistPinch * (1.25 - weight * 0.45);

      return `M ${startX.toFixed(1)} ${top1.toFixed(1)} C ${midX.toFixed(1)} ${topMid.toFixed(1)}, ${midX.toFixed(1)} ${topMid.toFixed(1)}, ${endX.toFixed(1)} ${top2.toFixed(1)} L ${endX.toFixed(1)} ${bot2.toFixed(1)} C ${midX.toFixed(1)} ${botMid.toFixed(1)}, ${midX.toFixed(1)} ${botMid.toFixed(1)}, ${startX.toFixed(1)} ${bot1.toFixed(1)} Z`;
    };

    const tick = (now: number) => {
      const dt = Math.min(0.032, Math.max(0.004, (now - (st.lastTs || now)) * 0.001));
      st.lastTs = now;

      const curActiveId = activeIdRef.current;
      const cache = boxCacheRef.current;
      const target = cache.get(curActiveId) || null;
      if (!target) {
        if (fillPathRef.current) fillPathRef.current.style.opacity = "0";
        if (rimPathRef.current) rimPathRef.current.style.opacity = "0";
        if (satPathRef.current) satPathRef.current.style.opacity = "0";
        if (bridgePathRef.current) bridgePathRef.current.style.opacity = "0";
        st.raf = 0;
        return;
      }

      if (!st.initialized || reducedMotion) {
        const persisted = persistKey && !reducedMotion ? CLUSTER_PERSIST_CACHE.get(persistKey) : undefined;
        const canHydrate =
          persisted &&
          persisted.w > 4 &&
          Math.abs(persisted.cw - track.clientWidth) < 60 &&
          Math.abs(persisted.h - target.h) < 16;
        if (canHydrate && persisted) {
          st.x = persisted.x;
          st.y = persisted.y;
          st.w = persisted.w;
          st.h = persisted.h;
          st.tailX = persisted.x;
          st.tailY = persisted.y;
          st.tailW = persisted.w;
          st.tailH = persisted.h;
        } else {
          st.x = target.x;
          st.y = target.y;
          st.w = target.w;
          st.h = target.h;
          st.tailX = target.x;
          st.tailY = target.y;
          st.tailW = target.w;
          st.tailH = target.h;
        }
        st.vx = 0;
        st.vy = 0;
        st.vw = 0;
        st.vh = 0;
        st.trailOp = 0;
        st.initialized = true;
      } else {
        // Snappy viscous spring: liquid droplet stretches mid-flight and settles crisply on arrival
        const k = 330;
        const d = 31.5;

        const ax = (target.x - st.x) * k - st.vx * d;
        const ay = (target.y - st.y) * k - st.vy * d;
        const aw = (target.w - st.w) * (k * 1.15) - st.vw * (d * 1.04);
        const ah = (target.h - st.h) * (k * 1.15) - st.vh * (d * 1.04);

        st.vx += ax * dt;
        st.vy += ay * dt;
        st.vw += aw * dt;
        st.vh += ah * dt;

        st.x += st.vx * dt;
        st.y += st.vy * dt;
        st.w = Math.max(12, st.w + st.vw * dt);
        st.h = Math.max(12, st.h + st.vh * dt);

        // Smooth tail recovery so settled capsules stay razor-sharp
        const tailFollow = 1 - Math.exp(-16 * dt);
        st.tailX += (st.x - st.tailX) * tailFollow;
        st.tailY += (st.y - st.tailY) * tailFollow;
        st.tailW += (st.w - st.tailW) * tailFollow;
        st.tailH += (st.h - st.tailH) * tailFollow;

        const sepDist = Math.hypot(st.x - st.tailX, st.y - st.tailY);
        const targetTrailOp = sepDist > 4 ? Math.min(1, sepDist / 28) : 0;
        st.trailOp += (targetTrailOp - st.trailOp) * (1 - Math.exp(-20 * dt));
      }

      if (persistKey) {
        CLUSTER_PERSIST_CACHE.set(persistKey, {
          x: target.x,
          y: target.y,
          w: target.w,
          h: target.h,
          cw: track.clientWidth,
        });
      }

      const speed = Math.hypot(st.vx, st.vy);
      const vxRatio = speed > 1 ? Math.abs(st.vx) / speed : 1;
      const vyRatio = 1 - vxRatio;
      const stretchX = reducedMotion
        ? 1
        : 1 + Math.min(0.22, (Math.abs(st.vx) / 2100) * (0.4 + 0.6 * vxRatio)) - Math.min(0.08, (Math.abs(st.vy) / 2400) * vyRatio);
      const squashY = reducedMotion
        ? 1
        : 1 + Math.min(0.16, (Math.abs(st.vy) / 2100) * vyRatio) - Math.min(0.12, (speed / 2800) * vxRatio);

      const dMain = capsulePath(st.x, st.y, st.w, st.h, stretchX, squashY);
      if (fillPathRef.current) {
        fillPathRef.current.setAttribute("d", dMain);
        fillPathRef.current.style.opacity = "1";
      }
      if (rimPathRef.current) {
        rimPathRef.current.setAttribute("d", dMain);
        rimPathRef.current.style.opacity = "1";
      }

      if (satPathRef.current && bridgePathRef.current) {
        if (!reducedMotion && st.trailOp > 0.05) {
          const dTail = capsulePath(st.tailX, st.tailY, st.tailW, st.tailH, 0.94, 0.92);
          const dBridge = meniscusBridgePath(
            st.x,
            st.y,
            st.w,
            st.h,
            st.tailX,
            st.tailY,
            st.tailW,
            st.tailH,
            st.trailOp
          );
          satPathRef.current.setAttribute("d", dTail);
          satPathRef.current.style.opacity = (st.trailOp * 0.34).toFixed(3);
          bridgePathRef.current.setAttribute("d", dBridge);
          bridgePathRef.current.style.opacity = (st.trailOp * 0.48).toFixed(3);
        } else {
          satPathRef.current.style.opacity = "0";
          bridgePathRef.current.style.opacity = "0";
        }
      }

      const delta =
        Math.abs(target.x - st.x) +
        Math.abs(target.y - st.y) +
        Math.abs(target.w - st.w) +
        Math.abs(target.h - st.h) +
        Math.abs(st.vx) +
        Math.abs(st.vy) +
        st.trailOp * 6;

      if (!reducedMotion && (delta > 0.35 || st.trailOp > 0.05)) {
        st.raf = requestAnimationFrame(tick);
      } else {
        st.raf = 0;
      }
    };

    const wake = () => {
      if (!st.raf) {
        st.lastTs = performance.now();
        st.raf = requestAnimationFrame(tick);
      }
    };
    st.wake = wake;

    wake();

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(() => {
        measureAll();
        wake();
      });
      ro.observe(container);
      ro.observe(track);
      Object.values(itemRefs.current).forEach((el) => {
        if (el) ro?.observe(el);
      });
    }

    const onResize = () => {
      measureAll();
      wake();
    };

    window.addEventListener("resize", onResize, { passive: true });
    return () => {
      st.wake = null;
      window.clearTimeout(settleTimer);
      if (st.raf) cancelAnimationFrame(st.raf);
      st.raf = 0;
      ro?.disconnect();
      window.removeEventListener("resize", onResize);
    };
  }, [itemsKey, reducedMotion, roundedClass, persistKey, scrollable]);

  return (
    <div
      ref={containerRef}
      className={`relative ${scrollable ? "overflow-x-auto sm:overflow-visible no-scrollbar" : ""} ${className}`}
    >
      {/* Unified Coordinate Track: SVG + Items Scroll Together 1:1 */}
      <div
        ref={trackRef}
        className={`relative flex items-center gap-1 ${
          verticalOnDesktop
            ? "w-max min-w-full lg:w-full lg:flex-col lg:items-stretch lg:gap-1.5"
            : scrollable
            ? "w-max sm:w-auto sm:flex-wrap min-w-full"
            : "min-w-full"
        }`}
      >
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 w-full h-full z-0 overflow-visible"
        >
          <defs>
            <linearGradient id={fillGradId} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="rgba(255,255,255,0.20)" />
              <stop offset="22%" stopColor={pillTint} />
              <stop offset="100%" stopColor={pillTint} stopOpacity="0.82" />
            </linearGradient>
            <linearGradient id={rimGradId} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="rgba(255,255,255,0.48)" />
              <stop offset="48%" stopColor="rgba(186,216,255,0.12)" />
              <stop offset="100%" stopColor="rgba(255,255,255,0.08)" />
            </linearGradient>
          </defs>
          <path ref={bridgePathRef} fill={`url(#${fillGradId})`} style={{ opacity: 0 }} />
          <path ref={satPathRef} fill={pillTint} style={{ opacity: 0 }} />
          <path ref={fillPathRef} fill={`url(#${fillGradId})`} style={{ opacity: 0 }} />
          <path
            ref={rimPathRef}
            fill="none"
            stroke={`url(#${rimGradId})`}
            strokeWidth="1"
            style={{ opacity: 0 }}
          />
        </svg>

        {items.map((item) => {
          const isActive = item.id === activeId;
          const handlePress = (e: React.PointerEvent<HTMLElement>) => {
            liquidEngine.emitImpulse({
              x: e.clientX,
              y: e.clientY,
              strength: 0.72,
              radius: 110,
            });
          };

          const baseClass = `relative z-10 shrink-0 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 ${roundedClass} text-xs font-medium transition-[color,background-color,transform,opacity] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] select-none touch-manipulation active:scale-[0.96] ${
            isActive ? "text-white font-semibold" : "text-slate-300 hover:text-white"
          } ${itemClassName}`;

          if (item.href) {
            return (
              <Link
                key={item.id}
                ref={(el) => {
                  itemRefs.current[item.id] = el;
                }}
                href={item.href}
                prefetch={item.href.startsWith("/dashboard") || item.href.startsWith("/api/") ? false : undefined}
                aria-label={item.ariaLabel}
                onPointerDown={handlePress}
                onClick={() => {
                  item.onClick?.();
                  onSelect?.(item.id);
                }}
                className={baseClass}
              >
                {item.label}
              </Link>
            );
          }

          return (
            <button
              key={item.id}
              type="button"
              ref={(el) => {
                itemRefs.current[item.id] = el;
              }}
              aria-label={item.ariaLabel}
              onPointerDown={handlePress}
              onClick={() => {
                item.onClick?.();
                onSelect?.(item.id);
              }}
              className={baseClass}
            >
              {item.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════
   LIQUID MODAL — Spatial Glass Depth & Focus-Safe Overlay
   ═══════════════════════════════════════════════════════════════════════ */

interface LiquidModalProps {
  open: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  maxWidthClass?: string;
  children: React.ReactNode;
}

export function LiquidModal({
  open,
  onClose,
  title,
  maxWidthClass = "max-w-lg",
  children,
}: LiquidModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={transition.enter}
          onClick={onClose}
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-[#03050d]/72 backdrop-blur-md"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ type: "spring", stiffness: 320, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className={`w-full ${maxWidthClass} liquid-glass liquid-glass-modal rounded-2xl p-5 sm:p-6 text-slate-100 relative overflow-hidden`}
          >
            {title && (
              <div className="mb-4 pb-3 border-b border-white/[0.08] font-semibold text-white text-base">
                {title}
              </div>
            )}
            <div className="relative z-10">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
