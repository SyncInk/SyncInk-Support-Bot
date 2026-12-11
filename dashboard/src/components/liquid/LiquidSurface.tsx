"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AnimatePresence,
  LayoutGroup,
  motion,
  useMotionValue,
  useSpring,
} from "framer-motion";
import { useLiquid } from "@/components/liquid/LiquidProvider";
import { useLiquidGlass } from "@/hooks/useLiquidGlass";
import { getCircularLensMap, liquidFilterRegistry } from "@/lib/liquid-optics";
import { navigateWithViewTransition } from "@/lib/view-transitions";

export type LiquidVariant =
  | "capsule"
  | "pill"
  | "dropdown"
  | "surface"
  | "elevated"
  | "panel"
  | "modal"
  | "subtle"
  | "matte";

export type LiquidAccent = "neutral" | "blue" | "cyan" | "purple" | "emerald" | "amber" | "red";

const ACCENT_TINT: Record<LiquidAccent, string> = {
  neutral: "rgba(10, 14, 28, 0.24)",
  blue: "rgba(56, 189, 248, 0.10)",
  cyan: "rgba(6, 182, 212, 0.12)",
  purple: "rgba(100, 59, 234, 0.14)",
  emerald: "rgba(16, 185, 129, 0.11)",
  amber: "rgba(245, 158, 11, 0.11)",
  red: "rgba(239, 68, 68, 0.13)",
};

const VARIANT_CLASSES: Record<LiquidVariant, string> = {
  capsule: "liquid-glass-refract liquid-glass-capsule rounded-full",
  pill: "liquid-glass-refract liquid-glass-pill rounded-full",
  dropdown: "liquid-glass-refract liquid-glass-dropdown rounded-2xl",
  modal: "liquid-glass-refract liquid-glass-modal rounded-2xl",
  matte: "liquid-matte rounded-2xl",
  surface: "liquid-matte rounded-2xl",
  elevated: "liquid-matte liquid-matte-elevated rounded-2xl",
  panel: "liquid-matte rounded-2xl",
  subtle: "liquid-matte liquid-matte-subtle rounded-xl",
};

const REFRACTIVE_VARIANTS = new Set<LiquidVariant>(["capsule", "pill", "dropdown", "modal"]);

const SPRING_BASE = {
  type: "spring" as const,
  stiffness: 380,
  damping: 30,
  mass: 0.9,
};

const SPRING_RELEASE = {
  type: "spring" as const,
  stiffness: 380,
  damping: 24,
  mass: 0.9,
};

export interface LiquidDebugSnapshot {
  id: string;
  displacementUrl: string;
  rimUrl: string;
  width: number;
  height: number;
  radius: number;
  bezelWidth: number;
  scale: number;
  tier: number;
  active: boolean;
}

export interface LiquidGlassProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: LiquidVariant;
  accent?: LiquidAccent;
  /** Override whether SVG refraction applies (defaults to small controls only: capsule, pill, dropdown, modal) */
  refraction?: boolean;
  physicsGroup?: string;
  physics?: boolean;
  interactive?: boolean;
  draggable?: boolean;
  maxShift?: number;
  renderBackend?: "webgl" | "css";
  magnetic?: number;
  ripple?: boolean;
  chromatic?: boolean;
  priority?: 1 | 2 | 3;
  bezelWidth?: number;
  glassThickness?: number;
  blurPx?: number;
  saturate?: number;
  caustic?: boolean;
  onDebugSnapshot?: (snap: LiquidDebugSnapshot) => void;
  as?: "div" | "section" | "article" | "aside" | "nav" | "header" | "footer";
}

/**
 * Unified UI Surface Component:
 * - Small controls (`capsule`, `pill`, `dropdown`, `modal`, or explicit `refraction`):
 *   true Chromium SVG convex-bezel optical refraction (`blur(0.8px)`) with crisp RGB chromatic rim,
 *   Tier 2 blur+rim fallback (Safari/Firefox), Tier 3 solid fallback.
 * - Large panels (`surface`, `panel`, `matte`, `elevated`, `subtle`):
 *   restrained pro dark matte styling (`#0a0c16/82`, `1px` hairline, soft shadow, zero refraction/wash).
 */
export const LiquidGlass = React.forwardRef<HTMLElement, LiquidGlassProps>(function LiquidGlass(
  {
    variant = "surface",
    accent = "neutral",
    refraction,
    physicsGroup,
    physics = true,
    interactive = false,
    draggable = false,
    maxShift,
    renderBackend,
    magnetic = 0,
    ripple = true,
    chromatic = true,
    priority,
    bezelWidth = 20,
    glassThickness = 56,
    blurPx = 0.8,
    saturate = 1.45,
    caustic = false,
    onDebugSnapshot,
    as = "div",
    className = "",
    style,
    children,
    onPointerEnter,
    onPointerMove,
    onPointerLeave,
    onPointerDown,
    onPointerUp,
    onClick,
    ...rest
  },
  forwardedRef
) {
  const localRef = useRef<HTMLElement | null>(null);
  const { reducedMotion } = useLiquid();

  const shouldRefract = refraction ?? REFRACTIVE_VARIANTS.has(variant);
  const resolvedPriority: 1 | 2 | 3 =
    priority ?? (variant === "capsule" || variant === "dropdown" || variant === "modal" ? 3 : 2);

  const setRefs = (node: HTMLElement | null) => {
    localRef.current = node;
    if (typeof forwardedRef === "function") forwardedRef(node);
    else if (forwardedRef) (forwardedRef as React.MutableRefObject<HTMLElement | null>).current = node;
  };

  const magneticPx = magnetic > 0 ? Math.min(8, magnetic <= 1 ? magnetic * 8 : magnetic) : 0;
  const optics = useLiquidGlass(localRef, {
    bezelWidth,
    glassThickness,
    refraction: shouldRefract && chromatic,
    magnetic: magneticPx,
    priority: resolvedPriority,
    disabled: !shouldRefract,
    blurPx,
    saturate,
  });

  useEffect(() => {
    if (!onDebugSnapshot || !optics.displacementUrl) return;
    onDebugSnapshot({
      id: optics.debugInfo.filterId,
      displacementUrl: optics.displacementUrl,
      rimUrl: optics.rimUrl,
      width: optics.debugInfo.width,
      height: optics.debugInfo.height,
      radius: optics.debugInfo.radius,
      bezelWidth: optics.debugInfo.bezelWidth,
      scale: optics.debugInfo.scale,
      tier: optics.debugInfo.tier,
      active: optics.debugInfo.active,
    });
  }, [
    onDebugSnapshot,
    optics.displacementUrl,
    optics.rimUrl,
    optics.debugInfo.filterId,
    optics.debugInfo.width,
    optics.debugInfo.height,
    optics.debugInfo.radius,
    optics.debugInfo.bezelWidth,
    optics.debugInfo.scale,
    optics.debugInfo.tier,
    optics.debugInfo.active,
  ]);

  const isClickable = Boolean(onClick) || interactive || draggable;
  const [rippling, setRippling] = useState(false);

  const handleEnter = (e: React.PointerEvent<HTMLDivElement>) => {
    optics.bindPointer.onPointerEnter(e);
    onPointerEnter?.(e);
  };

  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    optics.bindPointer.onPointerMove(e);
    onPointerMove?.(e);
  };

  const handleLeave = (e: React.PointerEvent<HTMLDivElement>) => {
    optics.bindPointer.onPointerLeave(e);
    onPointerLeave?.(e);
  };

  const handleDown = (e: React.PointerEvent<HTMLDivElement>) => {
    optics.bindPointer.onPointerDown(e);
    const el = localRef.current;
    if (el && ripple && shouldRefract && !reducedMotion && optics.tier !== 3) {
      const rect = el.getBoundingClientRect();
      el.style.setProperty("--lg-ripple-x", `${((e.clientX - rect.left) / Math.max(1, rect.width)) * 100}%`);
      el.style.setProperty("--lg-ripple-y", `${((e.clientY - rect.top) / Math.max(1, rect.height)) * 100}%`);
      setRippling(true);
      window.setTimeout(() => setRippling(false), 480);
    }
    onPointerDown?.(e);
  };

  const handleUp = (e: React.PointerEvent<HTMLDivElement>) => {
    optics.bindPointer.onPointerUp(e);
    onPointerUp?.(e);
  };

  const Comp = as as React.ElementType;

  void physicsGroup;
  void maxShift;
  void renderBackend;
  void physics;
  void caustic;

  const pressScale =
    isClickable && !reducedMotion && optics.pressed
      ? "scale(0.96)"
      : "scale(1)";

  const tierClass =
    !shouldRefract
      ? ""
      : optics.tier === 3
      ? "lg-tier-3"
      : optics.tier === 1
      ? "lg-tier-1"
      : "lg-tier-2";

  return (
    <Comp
      ref={setRefs}
      data-lg-surface={shouldRefract ? `tier-${optics.tier}` : "matte"}
      data-lg-refract={optics.debugInfo.active ? "true" : "false"}
      data-lg-filter-id={shouldRefract ? optics.filterId : undefined}
      data-lg-pressed={optics.pressed ? "true" : "false"}
      onPointerEnter={handleEnter}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      onPointerDown={handleDown}
      onPointerUp={handleUp}
      onClick={onClick}
      className={`${VARIANT_CLASSES[variant]} ${tierClass} ${rippling ? "lg-rippling" : ""} ${className}`}
      style={
        {
          "--lg-accent": ACCENT_TINT[accent],
          ...optics.backdropStyle,
          transform:
            magneticPx > 0 && !reducedMotion
              ? `translate3d(var(--lg-mx, 0px), var(--lg-my, 0px), 0) ${pressScale}`
              : pressScale !== "scale(1)"
              ? pressScale
              : undefined,
          transition: isClickable && !reducedMotion ? "transform 280ms cubic-bezier(0.32, 0.72, 0, 1)" : undefined,
          ...style,
        } as React.CSSProperties
      }
      {...rest}
    >
      {/* Layer 4: Runtime Canvas Specular Rim Overlay (refractive small controls only) */}
      {shouldRefract && optics.rimUrl && optics.tier !== 3 && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[inherit] z-[2]"
          style={{
            backgroundImage: `url(${optics.rimUrl})`,
            backgroundSize: "100% 100%",
            opacity: optics.pressed ? 1 : optics.hovered ? 0.88 : 0.65,
            transition: "opacity 200ms ease",
          }}
        />
      )}

      {children}
    </Comp>
  );
});

/* ═══════════════════════════════════════════════════════════════════════
   LIQUID BUTTON — Crystal Refraction + Magnetic <= 8px + Spring Squish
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
  primary: "liquid-glass-btn liquid-btn-primary text-[#f4f6ff]",
  glass: "liquid-glass-btn liquid-btn-glass text-[#f4f6ff]",
  cyan: "liquid-glass-btn liquid-btn-cyan text-cyan-50",
  purple: "liquid-glass-btn liquid-btn-purple text-[#eeefff]",
  emerald: "liquid-glass-btn liquid-btn-emerald text-emerald-50",
  amber: "liquid-glass-btn liquid-btn-amber text-amber-50",
  danger: "liquid-glass-btn liquid-btn-danger text-red-50",
  ghost: "liquid-glass-btn liquid-btn-ghost text-[#c4cbe4] hover:text-[#f4f6ff]",
};

interface LiquidButtonBaseProps {
  tone?: LiquidButtonTone;
  physicsGroup?: string;
  magnetic?: number;
  bezelWidth?: number;
  glassThickness?: number;
  priority?: 1 | 2 | 3;
  onDebugSnapshot?: (snap: LiquidDebugSnapshot) => void;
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
  magnetic = 0.25,
  bezelWidth = 16,
  glassThickness = 56,
  priority,
  onDebugSnapshot,
  className = "",
  children,
  ...props
}: LiquidButtonProps) {
  const router = useRouter();
  const elRef = useRef<HTMLElement | null>(null);
  const { reducedMotion } = useLiquid();

  const maxMagnetic =
    tone === "primary" || tone === "purple"
      ? Math.min(8, Math.max(3, magnetic * 18))
      : Math.min(5, magnetic * 12);

  const optics = useLiquidGlass(elRef, {
    bezelWidth,
    glassThickness,
    refraction: tone !== "ghost",
    magnetic: maxMagnetic,
    priority: priority ?? (tone === "primary" ? 3 : 2),
    blurPx: 0.7,
    saturate: 1.45,
  });

  useEffect(() => {
    if (!onDebugSnapshot || !optics.displacementUrl) return;
    onDebugSnapshot({
      id: optics.debugInfo.filterId,
      displacementUrl: optics.displacementUrl,
      rimUrl: optics.rimUrl,
      width: optics.debugInfo.width,
      height: optics.debugInfo.height,
      radius: optics.debugInfo.radius,
      bezelWidth: optics.debugInfo.bezelWidth,
      scale: optics.debugInfo.scale,
      tier: optics.debugInfo.tier,
      active: optics.debugInfo.active,
    });
  }, [
    onDebugSnapshot,
    optics.displacementUrl,
    optics.rimUrl,
    optics.debugInfo.filterId,
    optics.debugInfo.width,
    optics.debugInfo.height,
    optics.debugInfo.radius,
    optics.debugInfo.bezelWidth,
    optics.debugInfo.scale,
    optics.debugInfo.tier,
    optics.debugInfo.active,
  ]);

  const tierClass =
    tone === "ghost"
      ? ""
      : optics.tier === 3
      ? "lg-tier-3"
      : optics.tier === 1
      ? "lg-tier-1"
      : "lg-tier-2";

  const sharedClasses = `${BUTTON_TONE_CLASSES[tone]} ${tierClass} min-h-[44px] ${className}`;
  const isInternalLink =
    "href" in props &&
    typeof props.href === "string" &&
    !props.external &&
    !props.href.startsWith("http");

  const sharedMotionStyle = {
    ...optics.backdropStyle,
    transform:
      !reducedMotion && optics.tier !== 3
        ? `translate3d(var(--lg-mx, 0px), var(--lg-my, 0px), 0) scale(${optics.pressed ? 0.96 : optics.hovered ? 1.02 : 1})`
        : undefined,
    transition: reducedMotion
      ? undefined
      : optics.pressed
      ? "transform 110ms cubic-bezier(0.32, 0.72, 0, 1), border-color 180ms ease, box-shadow 180ms ease"
      : "transform 340ms cubic-bezier(0.22, 1.35, 0.36, 1), border-color 220ms ease, box-shadow 240ms ease",
  } as React.CSSProperties;

  void physicsGroup;

  const setRef = (node: HTMLElement | null) => {
    elRef.current = node;
  };

  const rimOverlay =
    tone !== "ghost" && optics.rimUrl && optics.tier !== 3 ? (
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[inherit] z-[2]"
        style={{
          backgroundImage: `url(${optics.rimUrl})`,
          backgroundSize: "100% 100%",
          opacity: optics.pressed ? 0.96 : optics.hovered ? 0.85 : 0.62,
        }}
      />
    ) : null;

  if ("href" in props && typeof props.href === "string" && props.href.length > 0) {
    const { href, external, onClick, target, rel, ...restAnchor } = props as LiquidButtonAsLink;

    if (isInternalLink) {
      return (
        <Link
          ref={setRef as React.Ref<HTMLAnchorElement>}
          href={href}
          prefetch={href.startsWith("/dashboard") || href.startsWith("/api/") ? false : undefined}
          data-lg-surface={tone === "ghost" ? "matte" : `tier-${optics.tier}`}
          data-lg-refract={optics.debugInfo.active ? "true" : "false"}
          data-lg-filter-id={optics.filterId}
          onPointerEnter={optics.bindPointer.onPointerEnter}
          onPointerMove={optics.bindPointer.onPointerMove}
          onPointerLeave={optics.bindPointer.onPointerLeave}
          onPointerDown={optics.bindPointer.onPointerDown}
          onPointerUp={optics.bindPointer.onPointerUp}
          onClick={(e) => {
            onClick?.(e);
            if (!e.defaultPrevented && !href.includes("#")) {
              e.preventDefault();
              navigateWithViewTransition(router, href);
            }
          }}
          style={sharedMotionStyle}
          className={sharedClasses}
          {...restAnchor}
        >
          {rimOverlay}
          <span className="relative z-10 inline-flex items-center justify-center gap-2 lg-crisp-text">
            {children}
          </span>
        </Link>
      );
    }

    return (
      <a
        ref={setRef as React.Ref<HTMLAnchorElement>}
        href={href}
        target={external ? target || "_blank" : target}
        rel={external ? rel || "noopener noreferrer" : rel}
        data-lg-surface={tone === "ghost" ? "matte" : `tier-${optics.tier}`}
        data-lg-refract={optics.debugInfo.active ? "true" : "false"}
        data-lg-filter-id={optics.filterId}
        onPointerEnter={optics.bindPointer.onPointerEnter}
        onPointerMove={optics.bindPointer.onPointerMove}
        onPointerLeave={optics.bindPointer.onPointerLeave}
        onPointerDown={optics.bindPointer.onPointerDown}
        onPointerUp={optics.bindPointer.onPointerUp}
        onClick={onClick}
        style={sharedMotionStyle}
        className={sharedClasses}
        {...restAnchor}
      >
        {rimOverlay}
        <span className="relative z-10 inline-flex items-center justify-center gap-2 lg-crisp-text">
          {children}
        </span>
      </a>
    );
  }

  const { type = "button", onClick, ...restBtn } = props as LiquidButtonAsButton;
  return (
    <button
      ref={setRef as React.Ref<HTMLButtonElement>}
      type={type}
      data-lg-surface={tone === "ghost" ? "matte" : `tier-${optics.tier}`}
      data-lg-refract={optics.debugInfo.active ? "true" : "false"}
      data-lg-filter-id={optics.filterId}
      onPointerEnter={optics.bindPointer.onPointerEnter}
      onPointerMove={optics.bindPointer.onPointerMove}
      onPointerLeave={optics.bindPointer.onPointerLeave}
      onPointerDown={optics.bindPointer.onPointerDown}
      onPointerUp={optics.bindPointer.onPointerUp}
      onClick={onClick}
      style={sharedMotionStyle}
      className={sharedClasses}
      {...restBtn}
    >
      {rimOverlay}
      <span className="relative z-10 inline-flex items-center justify-center gap-2 lg-crisp-text">
        {children}
      </span>
    </button>
  );
}

/* ═══════════════════════════════════════════════════════════════════════
   LIQUID CLUSTER — Shared layoutId Sliding Refractive Active Pill
   ═══════════════════════════════════════════════════════════════════════ */

function RefractActivePill({
  layoutId,
  roundedClass,
  pillTint,
  reducedMotion,
  onDebugSnapshot,
}: {
  layoutId: string;
  roundedClass: string;
  pillTint: string;
  reducedMotion: boolean;
  onDebugSnapshot?: (snap: LiquidDebugSnapshot) => void;
}) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const optics = useLiquidGlass(ref, {
    bezelWidth: 14,
    glassThickness: 48,
    refraction: true,
    priority: 2,
    blurPx: 0.6,
    saturate: 1.5,
  });

  useEffect(() => {
    if (!onDebugSnapshot || !optics.displacementUrl) return;
    onDebugSnapshot({
      id: optics.debugInfo.filterId,
      displacementUrl: optics.displacementUrl,
      rimUrl: optics.rimUrl,
      width: optics.debugInfo.width,
      height: optics.debugInfo.height,
      radius: optics.debugInfo.radius,
      bezelWidth: optics.debugInfo.bezelWidth,
      scale: optics.debugInfo.scale,
      tier: optics.debugInfo.tier,
      active: optics.debugInfo.active,
    });
  }, [
    onDebugSnapshot,
    optics.displacementUrl,
    optics.rimUrl,
    optics.debugInfo.filterId,
    optics.debugInfo.width,
    optics.debugInfo.height,
    optics.debugInfo.radius,
    optics.debugInfo.bezelWidth,
    optics.debugInfo.scale,
    optics.debugInfo.tier,
    optics.debugInfo.active,
  ]);

  return (
    <motion.span
      ref={ref}
      layoutId={layoutId}
      transition={reducedMotion ? { duration: 0 } : SPRING_BASE}
      aria-hidden="true"
      data-lg-surface={`tier-${optics.tier}`}
      data-lg-refract={optics.debugInfo.active ? "true" : "false"}
      className={`absolute inset-0 ${roundedClass} border border-white/30 pointer-events-none`}
      style={{
        ...optics.backdropStyle,
        background: `linear-gradient(155deg, rgba(255,255,255,0.16) 0%, ${pillTint} 55%, rgba(100,59,234,0.18) 100%)`,
        boxShadow:
          "inset 0 1px 0 rgba(255,255,255,0.42), inset 0 -1px 0 rgba(6,8,18,0.35), 0 6px 18px -6px rgba(100,59,234,0.38)",
      }}
    />
  );
}

export interface LiquidClusterItem {
  id: string;
  label: React.ReactNode;
  href?: string;
  onClick?: () => void;
  ariaLabel?: string;
}

interface LiquidClusterProps {
  items: LiquidClusterItem[];
  activeId: string;
  onSelect?: (id: string) => void;
  className?: string;
  itemClassName?: string;
  pillTint?: string;
  roundedClass?: string;
  persistKey?: string;
  scrollable?: boolean;
  verticalOnDesktop?: boolean;
  gooey?: boolean;
  onActiveDebugSnapshot?: (snap: LiquidDebugSnapshot) => void;
}

export function LiquidCluster({
  items,
  activeId,
  onSelect,
  className = "",
  itemClassName = "",
  pillTint = "rgba(171, 131, 244, 0.16)",
  roundedClass = "rounded-full",
  persistKey,
  scrollable = false,
  verticalOnDesktop = false,
  gooey = true,
  onActiveDebugSnapshot,
}: LiquidClusterProps) {
  const autoGroupId = useId();
  const layoutId = `cluster-pill-${persistKey || autoGroupId}`;
  const { reducedMotion } = useLiquid();
  const router = useRouter();
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  void gooey;

  return (
    <LayoutGroup id={`lg-group-${persistKey || autoGroupId}`}>
      <div className={`relative ${scrollable ? "overflow-x-auto sm:overflow-visible no-scrollbar" : ""} ${className}`}>
        <div
          className={`relative flex items-center gap-1 ${
            verticalOnDesktop
              ? "w-max min-w-full lg:w-full lg:flex-col lg:items-stretch lg:gap-1.5"
              : scrollable
              ? "w-max sm:w-auto sm:flex-wrap min-w-full"
              : "min-w-full"
          }`}
        >
          {items.map((item) => {
            const isActive = item.id === activeId;
            const isHovered = item.id === hoveredId;

            const indicator = isActive ? (
              <RefractActivePill
                layoutId={layoutId}
                roundedClass={roundedClass}
                pillTint={pillTint}
                reducedMotion={reducedMotion}
                onDebugSnapshot={onActiveDebugSnapshot}
              />
            ) : isHovered && !reducedMotion ? (
              <motion.span
                layoutId={`${layoutId}-hover`}
                transition={{ type: "spring", stiffness: 420, damping: 32 }}
                aria-hidden="true"
                className={`absolute inset-0 ${roundedClass} bg-white/[0.06] border border-white/10 pointer-events-none`}
              />
            ) : null;

            const baseClass = `relative z-10 shrink-0 inline-flex items-center justify-center gap-1.5 min-h-[40px] sm:min-h-[36px] px-3.5 py-1.5 ${roundedClass} text-xs font-medium transition-colors duration-200 select-none touch-manipulation active:scale-[0.96] ${
              isActive ? "text-[#f4f6ff] font-semibold" : "text-[#c4cbe4] hover:text-[#f4f6ff]"
            } ${itemClassName}`;

            if (item.href) {
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  prefetch={item.href.startsWith("/dashboard") || item.href.startsWith("/api/") ? false : undefined}
                  aria-label={item.ariaLabel}
                  onMouseEnter={() => setHoveredId(item.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  onClick={(e) => {
                    item.onClick?.();
                    onSelect?.(item.id);
                    if (!item.href!.includes("#") && !item.href!.startsWith("http")) {
                      e.preventDefault();
                      navigateWithViewTransition(router, item.href!);
                    }
                  }}
                  className={baseClass}
                >
                  {indicator}
                  <span className="relative z-10 inline-flex items-center gap-1.5 lg-crisp-text">
                    {item.label}
                  </span>
                </Link>
              );
            }

            return (
              <button
                key={item.id}
                type="button"
                aria-label={item.ariaLabel}
                onMouseEnter={() => setHoveredId(item.id)}
                onMouseLeave={() => setHoveredId(null)}
                onClick={() => {
                  item.onClick?.();
                  onSelect?.(item.id);
                }}
                className={baseClass}
              >
                {indicator}
                <span className="relative z-10 inline-flex items-center gap-1.5 lg-crisp-text">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </LayoutGroup>
  );
}

/* ═══════════════════════════════════════════════════════════════════════
   HERO CURSOR-FOLLOWING OPTICAL GLASS LENS (120px Spherical Droplet)
   ═══════════════════════════════════════════════════════════════════════ */

export function LiquidHeroLens({
  containerRef,
  pinnedCenter,
  className = "",
  onDebugSnapshot,
}: {
  containerRef: React.RefObject<HTMLElement | null>;
  /** Optional static anchor (used cleanly by /lab/glass for ON/OFF A/B diff) */
  pinnedCenter?: { x: number; y: number } | null;
  className?: string;
  onDebugSnapshot?: (snap: LiquidDebugSnapshot) => void;
}) {
  const { tier, reducedMotion, disableSvgFilter } = useLiquid();
  const [visible, setVisible] = useState(Boolean(pinnedCenter));
  const [inView, setInView] = useState(!pinnedCenter);
  const lensRef = useRef<HTMLDivElement | null>(null);
  const rawX = useMotionValue(pinnedCenter ? pinnedCenter.x - 60 : 180);
  const rawY = useMotionValue(pinnedCenter ? pinnedCenter.y - 60 : 40);
  const smoothX = useSpring(rawX, { stiffness: 320, damping: 28, mass: 0.7 });
  const smoothY = useSpring(rawY, { stiffness: 320, damping: 28, mass: 0.7 });

  const autoId = useId();
  const lensFilterId = useMemo(
    () => `lg-hero-lens-${autoId.replace(/[^a-zA-Z0-9_-]/g, "")}`,
    [autoId]
  );

  const lensMap = useMemo(() => {
    if (tier === 3 || typeof window === "undefined") return "";
    return getCircularLensMap(120);
  }, [tier]);

  useEffect(() => {
    if (!pinnedCenter) {
      setInView(true);
      return;
    }
    const el = lensRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          setInView(entry.isIntersecting);
        }
      },
      { threshold: 0.01 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [pinnedCenter]);

  useEffect(() => {
    if (pinnedCenter) {
      rawX.set(pinnedCenter.x - 60);
      rawY.set(pinnedCenter.y - 60);
      setVisible(true);
    }
  }, [pinnedCenter, rawX, rawY]);

  useEffect(() => {
    if (tier !== 1 || (!visible && !pinnedCenter) || !inView || !lensMap) {
      liquidFilterRegistry.remove(lensFilterId);
      return;
    }
    liquidFilterRegistry.upsert({
      id: lensFilterId,
      displacementUrl: lensMap,
      width: 120,
      height: 120,
      baseScale: 54,
      pressed: false,
      priority: 3,
      inView,
    });
    if (onDebugSnapshot) {
      onDebugSnapshot({
        id: lensFilterId,
        displacementUrl: lensMap,
        rimUrl: "",
        width: 120,
        height: 120,
        radius: 60,
        bezelWidth: 24,
        scale: 54,
        tier,
        active: !disableSvgFilter,
      });
    }
    return () => {
      liquidFilterRegistry.remove(lensFilterId);
    };
  }, [tier, visible, pinnedCenter, inView, lensMap, lensFilterId, onDebugSnapshot, disableSvgFilter]);

  useEffect(() => {
    if (pinnedCenter) return;
    const container = containerRef.current;
    if (!container || tier === 3 || reducedMotion) return;
    if (!window.matchMedia?.("(hover: hover) and (pointer: fine)")?.matches) return;

    const onEnter = () => setVisible(true);
    const onLeave = () => setVisible(false);
    const onMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      rawX.set(e.clientX - rect.left - 60);
      rawY.set(e.clientY - rect.top - 60);
      if (!visible) setVisible(true);
    };

    container.addEventListener("pointerenter", onEnter, { passive: true });
    container.addEventListener("pointerleave", onLeave, { passive: true });
    container.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      container.removeEventListener("pointerenter", onEnter);
      container.removeEventListener("pointerleave", onLeave);
      container.removeEventListener("pointermove", onMove);
    };
  }, [containerRef, pinnedCenter, rawX, rawY, tier, reducedMotion, visible]);

  if ((tier === 3 || reducedMotion) && !pinnedCenter) return null;

  const filterStr =
    tier === 3
      ? "none"
      : tier === 1
      ? disableSvgFilter
        ? "contrast(1.06) saturate(1.45) brightness(1.08)"
        : `url(#${lensFilterId}) contrast(1.06) saturate(1.45) brightness(1.08)`
      : "blur(3px) brightness(1.1) saturate(1.6)";

  return (
    <motion.div
      ref={lensRef}
      aria-hidden="true"
      data-lg-surface={`tier-${tier}`}
      data-lg-refract={tier === 1 && !disableSvgFilter ? "true" : "false"}
      data-lg-filter-id={lensFilterId}
      initial={false}
      animate={{
        opacity: visible || pinnedCenter ? 1 : 0,
        scale: visible || pinnedCenter ? 1 : 0.78,
      }}
      transition={pinnedCenter ? { duration: 0 } : SPRING_RELEASE}
      style={{
        x: pinnedCenter ? pinnedCenter.x - 60 : smoothX,
        y: pinnedCenter ? pinnedCenter.y - 60 : smoothY,
        backdropFilter: filterStr,
        WebkitBackdropFilter: filterStr,
      }}
      className={`${
        pinnedCenter ? "block" : "hidden lg:block"
      } pointer-events-none absolute top-0 left-0 w-[120px] h-[120px] rounded-full z-30 border border-white/40 shadow-[inset_0_2px_10px_rgba(255,255,255,0.45),inset_0_-4px_12px_rgba(100,59,234,0.28),0_14px_32px_-12px_rgba(0,0,0,0.68)] ${className}`}
    >
      <div
        className="w-full h-full rounded-full"
        style={{
          background:
            "radial-gradient(circle at 28% 24%, rgba(255,255,255,0.34) 0%, rgba(220,202,249,0.06) 36%, rgba(6,8,18,0.02) 72%, rgba(171,131,244,0.16) 100%)",
        }}
      />
    </motion.div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════
   REFRACTIVE GLASS-LENS SWITCH & SLIDER KNOBS
   (Rendered as siblings over the track so no backdrop root blocks refraction)
   ═══════════════════════════════════════════════════════════════════════ */

export function LiquidSwitch({
  checked,
  onChange,
  label,
  className = "",
  onDebugSnapshot,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label?: string;
  className?: string;
  onDebugSnapshot?: (snap: LiquidDebugSnapshot) => void;
}) {
  const { reducedMotion } = useLiquid();
  const knobRef = useRef<HTMLSpanElement | null>(null);
  const optics = useLiquidGlass(knobRef, {
    bezelWidth: 11,
    glassThickness: 48,
    refraction: true,
    priority: 2,
    blurPx: 0.4,
    saturate: 1.5,
  });

  useEffect(() => {
    if (!onDebugSnapshot || !optics.displacementUrl) return;
    onDebugSnapshot({
      id: optics.debugInfo.filterId,
      displacementUrl: optics.displacementUrl,
      rimUrl: optics.rimUrl,
      width: optics.debugInfo.width,
      height: optics.debugInfo.height,
      radius: optics.debugInfo.radius,
      bezelWidth: optics.debugInfo.bezelWidth,
      scale: optics.debugInfo.scale,
      tier: optics.debugInfo.tier,
      active: optics.debugInfo.active,
    });
  }, [
    onDebugSnapshot,
    optics.displacementUrl,
    optics.rimUrl,
    optics.debugInfo.filterId,
    optics.debugInfo.width,
    optics.debugInfo.height,
    optics.debugInfo.radius,
    optics.debugInfo.bezelWidth,
    optics.debugInfo.scale,
    optics.debugInfo.tier,
    optics.debugInfo.active,
  ]);

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`group relative inline-flex items-center w-16 h-9 min-h-[44px] touch-manipulation ${className}`}
    >
      {/* Track (sibling beneath lens knob — no transform/filter barrier) */}
      <span
        aria-hidden="true"
        className={`w-16 h-9 rounded-full transition-colors duration-200 border ${
          checked
            ? "bg-[#643bea]/45 border-[#dccaf9]/45 shadow-[inset_0_2px_6px_rgba(6,8,18,0.45),0_0_14px_rgba(100,59,234,0.3)]"
            : "bg-[#0a0d18]/65 border-white/15 shadow-[inset_0_2px_6px_rgba(0,0,0,0.65)]"
        }`}
      />
      {/* Refractive Lens Knob */}
      <motion.span
        ref={knobRef}
        data-lg-surface={`tier-${optics.tier}`}
        data-lg-refract={optics.debugInfo.active ? "true" : "false"}
        data-lg-filter-id={optics.filterId}
        animate={{ x: checked ? 30 : 4 }}
        transition={reducedMotion ? { duration: 0 } : SPRING_BASE}
        style={optics.backdropStyle}
        className="pointer-events-none absolute top-1/2 -mt-3.5 left-0 w-7 h-7 rounded-full border border-white/60 bg-white/15 shadow-[inset_0_1px_2px_rgba(255,255,255,0.85),0_3px_10px_rgba(0,0,0,0.45)]"
      />
    </button>
  );
}

export function LiquidSlider({
  value,
  min = 0,
  max = 100,
  step = 1,
  onChange,
  label,
  className = "",
  onDebugSnapshot,
}: {
  value: number;
  min?: number;
  max?: number;
  step?: number;
  onChange: (val: number) => void;
  label: string;
  className?: string;
  onDebugSnapshot?: (snap: LiquidDebugSnapshot) => void;
}) {
  const knobRef = useRef<HTMLDivElement | null>(null);
  const optics = useLiquidGlass(knobRef, {
    bezelWidth: 11,
    glassThickness: 48,
    refraction: true,
    priority: 2,
    blurPx: 0.4,
    saturate: 1.5,
  });

  useEffect(() => {
    if (!onDebugSnapshot || !optics.displacementUrl) return;
    onDebugSnapshot({
      id: optics.debugInfo.filterId,
      displacementUrl: optics.displacementUrl,
      rimUrl: optics.rimUrl,
      width: optics.debugInfo.width,
      height: optics.debugInfo.height,
      radius: optics.debugInfo.radius,
      bezelWidth: optics.debugInfo.bezelWidth,
      scale: optics.debugInfo.scale,
      tier: optics.debugInfo.tier,
      active: optics.debugInfo.active,
    });
  }, [
    onDebugSnapshot,
    optics.displacementUrl,
    optics.rimUrl,
    optics.debugInfo.filterId,
    optics.debugInfo.width,
    optics.debugInfo.height,
    optics.debugInfo.radius,
    optics.debugInfo.bezelWidth,
    optics.debugInfo.scale,
    optics.debugInfo.tier,
    optics.debugInfo.active,
  ]);

  const pct = Math.max(0, Math.min(100, ((value - min) / Math.max(1e-5, max - min)) * 100));
  return (
    <div className={`relative flex items-center min-h-[44px] ${className}`}>
      <div className="relative w-full h-3 rounded-full bg-[#090c17]/75 border border-white/15 shadow-[inset_0_2px_6px_rgba(0,0,0,0.6)]">
        <div
          className="h-full rounded-full bg-gradient-to-r from-[#643bea] to-[#ab83f4]"
          style={{ width: `${pct}%` }}
        />
      </div>
      <div
        ref={knobRef}
        aria-hidden="true"
        data-lg-surface={`tier-${optics.tier}`}
        data-lg-refract={optics.debugInfo.active ? "true" : "false"}
        data-lg-filter-id={optics.filterId}
        className="pointer-events-none absolute w-7 h-7 -ml-3.5 rounded-full border border-white/60 bg-white/15 shadow-[inset_0_1px_2px_rgba(255,255,255,0.85),0_4px_12px_rgba(6,8,18,0.65)]"
        style={{
          left: `${pct}%`,
          ...optics.backdropStyle,
        }}
      />
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={label}
        onChange={(e) => onChange(Number(e.target.value))}
        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
      />
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════
   LIQUID MODAL — Clean Spatial Modal Overlay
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
          transition={{ duration: 0.22 }}
          onClick={onClose}
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-[#050609]/76 backdrop-blur-md"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={SPRING_BASE}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            className={`w-full ${maxWidthClass} liquid-glass-modal rounded-2xl p-5 sm:p-6 text-[#f4f6ff] relative overflow-hidden`}
          >
            {title && (
              <div className="mb-4 pb-3 border-b border-white/[0.08] font-semibold text-white text-base lg-crisp-text">
                {title}
              </div>
            )}
            <div className="relative z-10 lg-crisp-text">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
