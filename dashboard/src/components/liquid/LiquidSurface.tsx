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
  useVelocity,
  useTransform,
} from "framer-motion";
import { useLiquid } from "@/components/liquid/LiquidProvider";
import { useLiquidGlass } from "@/hooks/useLiquidGlass";
import { getCircularLensMap, liquidFilterRegistry } from "@/lib/liquid-optics";
import { navigateWithViewTransition } from "@/lib/view-transitions";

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
  neutral: "rgba(18, 22, 42, 0.42)",
  blue: "rgba(100, 59, 234, 0.22)",
  cyan: "rgba(6, 182, 212, 0.20)",
  purple: "rgba(171, 131, 244, 0.22)",
  emerald: "rgba(16, 185, 129, 0.18)",
  amber: "rgba(245, 158, 11, 0.18)",
  red: "rgba(239, 68, 68, 0.20)",
};

const VARIANT_CLASSES: Record<LiquidVariant, string> = {
  surface: "liquid-glass liquid-glass-surface rounded-2xl",
  elevated: "liquid-glass liquid-glass-elevated rounded-2xl",
  capsule: "liquid-glass liquid-glass-capsule rounded-full",
  panel: "liquid-glass liquid-glass-panel rounded-2xl",
  modal: "liquid-glass liquid-glass-modal rounded-2xl",
  pill: "liquid-glass liquid-glass-pill rounded-full",
  subtle: "liquid-glass liquid-glass-subtle rounded-xl",
};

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

export interface LiquidGlassProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: LiquidVariant;
  accent?: LiquidAccent;
  /** Group ID preserved for compatibility with physics clusters */
  physicsGroup?: string;
  /** Enable spring press & pointer light optics */
  physics?: boolean;
  /** Enable interactive squish & hover lift */
  interactive?: boolean;
  /** Allow legacy drag interactions safely without blurring inner text */
  draggable?: boolean;
  /** Maximum pull displacement */
  maxShift?: number;
  /** Legacy prop kept compatible */
  renderBackend?: "webgl" | "css";
  /** Magnetic pull on hover in px multiplier (capped <= 8px) */
  magnetic?: number;
  /** Enable tactile ripple highlight on click */
  ripple?: boolean;
  /** Enable chromatic dispersion */
  chromatic?: boolean;
  /** Refraction priority inside global 6-filter viewport budget */
  priority?: 1 | 2 | 3;
  /** Convex squircle bezel thickness in px (12-28) */
  bezelWidth?: number;
  /** Optical glass thickness multiplier */
  glassThickness?: number;
  /** Show subtle moving ambient caustic light */
  caustic?: boolean;
  as?: "div" | "section" | "article" | "aside" | "nav" | "header" | "footer";
}

/**
 * Reusable Apple iOS 26 / visionOS Optical Liquid Glass Surface:
 * Layer stack bottom-to-top:
 * 1. Refraction (`backdrop-filter: url(#lg-*) blur() saturate() brightness()` in Tier 1 Chromium;
 *    smooth optical blur + specular fallback in Tier 2 Safari/Firefox; solid surface in Tier 3)
 * 2. Runtime Canvas Convex Squircle Displacement + Chromatic RGB Dispersion (1 : 1.06 : 1.12)
 * 3. Directional Specular Rim Map + Pointer-Tracked Light Angle (`--lx`, `--ly`)
 * 4. Tinted Depth + Top-Left Specular Inset + Multi-Layer Shadow + Mask Border
 * 5. Subtle 3.5% Grain & Caustic Sheen Overlay
 * 6. Crisp Undistorted Foreground Content (`lg-crisp-text`)
 */
export const LiquidGlass = React.forwardRef<HTMLElement, LiquidGlassProps>(function LiquidGlass(
  {
    variant = "surface",
    accent = "neutral",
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
    bezelWidth = 18,
    glassThickness = 14,
    caustic = false,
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

  const resolvedPriority: 1 | 2 | 3 =
    priority ?? (variant === "capsule" || variant === "modal" ? 3 : variant === "elevated" || variant === "panel" ? 2 : 1);

  const setRefs = (node: HTMLElement | null) => {
    localRef.current = node;
    if (typeof forwardedRef === "function") forwardedRef(node);
    else if (forwardedRef) (forwardedRef as React.MutableRefObject<HTMLElement | null>).current = node;
  };

  const magneticPx = magnetic > 0 ? Math.min(8, magnetic <= 1 ? magnetic * 8 : magnetic) : 0;
  const optics = useLiquidGlass(localRef, {
    bezelWidth,
    glassThickness,
    refraction: chromatic && variant !== "subtle",
    magnetic: magneticPx,
    priority: resolvedPriority,
    disabled: !physics && !chromatic,
  });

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
    if (el && ripple && !reducedMotion && optics.tier !== 3) {
      const rect = el.getBoundingClientRect();
      el.style.setProperty("--lg-ripple-x", `${((e.clientX - rect.left) / Math.max(1, rect.width)) * 100}%`);
      el.style.setProperty("--lg-ripple-y", `${((e.clientY - rect.top) / Math.max(1, rect.height)) * 100}%`);
      setRippling(true);
      window.setTimeout(() => setRippling(false), 540);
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

  const pressScale =
    isClickable && !reducedMotion && optics.pressed
      ? "scale(0.96)"
      : "scale(1)";

  return (
    <Comp
      ref={setRefs}
      data-lg-surface={`tier-${optics.tier}`}
      data-lg-refract={optics.hasFilterSlot ? "true" : "false"}
      data-lg-pressed={optics.pressed ? "true" : "false"}
      onPointerEnter={handleEnter}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      onPointerDown={handleDown}
      onPointerUp={handleUp}
      onClick={onClick}
      className={`${VARIANT_CLASSES[variant]} ${chromatic && optics.tier !== 3 ? "lg-chromatic" : ""} ${
        optics.tier === 3 ? "lg-tier-3" : optics.tier === 1 ? "lg-tier-1" : "lg-tier-2"
      } ${rippling ? "lg-rippling" : ""} ${className}`}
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
      {/* Layer 4: Runtime Canvas Specular Rim Map Overlay */}
      {optics.rimUrl && optics.tier !== 3 && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[inherit] z-[2]"
          style={{
            backgroundImage: `url(${optics.rimUrl})`,
            backgroundSize: "100% 100%",
            opacity: optics.pressed ? 0.95 : optics.hovered ? 0.8 : 0.56,
            mixBlendMode: "screen",
            transition: "opacity 220ms ease",
          }}
        />
      )}

      {/* Subtle Caustic Light Sweep (elevated glass cards) */}
      {(caustic || variant === "elevated" || variant === "panel") && optics.tier !== 3 && !reducedMotion && (
        <span aria-hidden="true" className="lg-caustic-layer" />
      )}

      {/* Layer 6: Fine 3.5% Grain Overlay */}
      {optics.tier !== 3 && <span aria-hidden="true" className="lg-glass-grain" />}

      {children}
    </Comp>
  );
});

/* ═══════════════════════════════════════════════════════════════════════
   LIQUID BUTTON — Magnetic <= 8px + Spring Squish 0.96 + View Transitions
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
  magnetic = 0.35,
  className = "",
  children,
  ...props
}: LiquidButtonProps) {
  const router = useRouter();
  const elRef = useRef<HTMLElement | null>(null);
  const { reducedMotion } = useLiquid();

  // Primary CTAs allow up to 8px magnetic pull; secondary pills keep subtler attraction
  const maxMagnetic = tone === "primary" || tone === "purple" ? Math.min(8, Math.max(4, magnetic * 20)) : Math.min(5, magnetic * 14);

  const optics = useLiquidGlass(elRef, {
    bezelWidth: 14,
    glassThickness: 12,
    refraction: tone === "primary" || tone === "purple",
    magnetic: maxMagnetic,
    priority: tone === "primary" ? 2 : 1,
  });

  const sharedClasses = `${BUTTON_TONE_CLASSES[tone]} min-h-[44px] ${className}`;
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

  if ("href" in props && typeof props.href === "string" && props.href.length > 0) {
    const { href, external, onClick, target, rel, ...restAnchor } = props as LiquidButtonAsLink;

    if (isInternalLink) {
      return (
        <Link
          ref={setRef as React.Ref<HTMLAnchorElement>}
          href={href}
          prefetch={href.startsWith("/dashboard") || href.startsWith("/api/") ? false : undefined}
          data-lg-surface={`tier-${optics.tier}`}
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
        data-lg-surface={`tier-${optics.tier}`}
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
      data-lg-surface={`tier-${optics.tier}`}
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
      <span className="relative z-10 inline-flex items-center justify-center gap-2 lg-crisp-text">
        {children}
      </span>
    </button>
  );
}

/* ═══════════════════════════════════════════════════════════════════════
   LIQUID CLUSTER — Shared layoutId Morph + Gooey SVG Metaball Filter
   ═══════════════════════════════════════════════════════════════════════ */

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
}

export function LiquidCluster({
  items,
  activeId,
  onSelect,
  className = "",
  itemClassName = "",
  pillTint = "rgba(171, 131, 244, 0.22)",
  roundedClass = "rounded-full",
  persistKey,
  scrollable = false,
  verticalOnDesktop = false,
  gooey = true,
}: LiquidClusterProps) {
  const autoGroupId = useId();
  const layoutId = `cluster-pill-${persistKey || autoGroupId}`;
  const { tier, reducedMotion } = useLiquid();
  const router = useRouter();
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  return (
    <LayoutGroup id={`lg-group-${persistKey || autoGroupId}`}>
      <div
        className={`relative ${scrollable ? "overflow-x-auto sm:overflow-visible no-scrollbar" : ""} ${className}`}
      >
        <div
          style={
            gooey && tier !== 3 && !reducedMotion
              ? { filter: "url(#lg-gooey-merge)" }
              : undefined
          }
          className="pointer-events-none absolute inset-0"
          aria-hidden="true"
        />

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
              <motion.span
                layoutId={layoutId}
                transition={reducedMotion ? { duration: 0 } : SPRING_BASE}
                aria-hidden="true"
                className={`absolute inset-0 ${roundedClass} border border-white/25 pointer-events-none`}
                style={{
                  background: `linear-gradient(155deg, rgba(255,255,255,0.20) 0%, ${pillTint} 55%, rgba(100,59,234,0.22) 100%)`,
                  boxShadow:
                    "inset 0 1px 0 rgba(255,255,255,0.34), inset 0 -1px 0 rgba(0,0,0,0.25), 0 6px 18px -6px rgba(100,59,234,0.45)",
                }}
              />
            ) : isHovered && !reducedMotion ? (
              <motion.span
                layoutId={`${layoutId}-hover`}
                transition={{ type: "spring", stiffness: 420, damping: 32 }}
                aria-hidden="true"
                className={`absolute inset-0 ${roundedClass} bg-white/[0.07] border border-white/10 pointer-events-none`}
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
   HERO CURSOR-FOLLOWING OPTICAL GLASS LENS (120px Desktop-Only)
   ═══════════════════════════════════════════════════════════════════════ */

export function LiquidHeroLens({
  containerRef,
}: {
  containerRef: React.RefObject<HTMLElement | null>;
}) {
  const { tier, reducedMotion } = useLiquid();
  const [visible, setVisible] = useState(false);
  const lensRef = useRef<HTMLDivElement | null>(null);
  const lensFilterId = "lg-hero-cursor-lens";

  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const smoothX = useSpring(rawX, { stiffness: 320, damping: 28, mass: 0.7 });
  const smoothY = useSpring(rawY, { stiffness: 320, damping: 28, mass: 0.7 });
  const vx = useVelocity(smoothX);
  const scaleX = useTransform(vx, [-800, 0, 800], [1.06, 1, 1.06]);

  const lensMap = useMemo(() => {
    if (tier === 3 || typeof window === "undefined") return "";
    return getCircularLensMap(120);
  }, [tier]);

  // Register high-priority slot so Hero Lens gets Tier 1 circular spherical dispersion
  useEffect(() => {
    if (tier !== 1 || !visible || !lensMap) {
      liquidFilterRegistry.remove(lensFilterId);
      return;
    }
    liquidFilterRegistry.upsert({
      id: lensFilterId,
      displacementUrl: lensMap,
      width: 120,
      height: 120,
      baseScale: 24,
      pressed: false,
      priority: 3,
      inView: true,
    });
    return () => {
      liquidFilterRegistry.remove(lensFilterId);
    };
  }, [tier, visible, lensMap]);

  useEffect(() => {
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
  }, [containerRef, rawX, rawY, tier, reducedMotion, visible]);

  if (tier === 3 || reducedMotion) return null;

  return (
    <motion.div
      ref={lensRef}
      aria-hidden="true"
      data-lg-surface={`tier-${tier}`}
      initial={false}
      animate={{
        opacity: visible ? 1 : 0,
        scale: visible ? 1 : 0.72,
      }}
      transition={SPRING_RELEASE}
      style={{
        x: smoothX,
        y: smoothY,
        scaleX,
        backdropFilter:
          tier === 1
            ? `url(#${lensFilterId}) brightness(1.1) contrast(1.06) saturate(1.4)`
            : "blur(2px) brightness(1.12) saturate(1.6)",
        WebkitBackdropFilter:
          tier === 1
            ? `url(#${lensFilterId}) brightness(1.1) contrast(1.06) saturate(1.4)`
            : "blur(2px) brightness(1.12) saturate(1.6)",
      }}
      className="hidden lg:block pointer-events-none absolute top-0 left-0 w-[120px] h-[120px] rounded-full z-20 will-change-transform border border-[#dccaf9]/45 shadow-[inset_0_2px_10px_rgba(255,255,255,0.45),inset_0_-4px_12px_rgba(100,59,234,0.35),0_12px_28px_-10px_rgba(100,59,234,0.5)]"
    >
      {/* Curved specular glare inside the optical lens */}
      <div
        className="w-full h-full rounded-full"
        style={{
          background:
            "radial-gradient(circle at 30% 26%, rgba(255,255,255,0.42) 0%, rgba(220,202,249,0.08) 38%, rgba(6,8,18,0.05) 75%, rgba(171,131,244,0.22) 100%)",
        }}
      />
    </motion.div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════
   GLASS-LENS TOGGLE SWITCH & REFRACTIVE SLIDER CONTROLS
   ═══════════════════════════════════════════════════════════════════════ */

export function LiquidSwitch({
  checked,
  onChange,
  label,
  className = "",
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label?: string;
  className?: string;
}) {
  const { reducedMotion } = useLiquid();

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`group relative inline-flex items-center min-h-[44px] px-1 touch-manipulation ${className}`}
    >
      <span
        className={`relative inline-flex w-14 h-8 rounded-full p-1 transition-colors duration-200 border ${
          checked
            ? "bg-[#643bea]/50 border-[#dccaf9]/45 shadow-[inset_0_2px_6px_rgba(6,8,18,0.45),0_0_16px_rgba(100,59,234,0.35)]"
            : "bg-[#0e1222]/70 border-white/15 shadow-[inset_0_2px_6px_rgba(0,0,0,0.6)]"
        }`}
      >
        <motion.span
          layout
          transition={reducedMotion ? { duration: 0 } : SPRING_BASE}
          className={`w-6 h-6 rounded-full border border-white/55 backdrop-blur-md shadow-[inset_0_1px_2px_rgba(255,255,255,0.7),0_3px_10px_rgba(0,0,0,0.45)] ${
            checked ? "ml-6 bg-white/35" : "ml-0 bg-white/20"
          }`}
        />
      </span>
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
}: {
  value: number;
  min?: number;
  max?: number;
  step?: number;
  onChange: (val: number) => void;
  label: string;
  className?: string;
}) {
  const pct = Math.max(0, Math.min(100, ((value - min) / Math.max(1e-5, max - min)) * 100));
  return (
    <div className={`relative flex items-center min-h-[44px] ${className}`}>
      <div className="relative w-full h-3 rounded-full bg-[#0b0f1e]/85 border border-white/15 shadow-[inset_0_2px_6px_rgba(0,0,0,0.6)] overflow-hidden">
        <div
          className="h-full rounded-full bg-gradient-to-r from-[#643bea] to-[#ab83f4]"
          style={{ width: `${pct}%` }}
        />
      </div>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute w-6 h-6 -ml-3 rounded-full border border-[#dccaf9]/70 bg-white/25 backdrop-blur-md shadow-[inset_0_1px_2px_rgba(255,255,255,0.75),0_4px_12px_rgba(6,8,18,0.65)]"
        style={{ left: `${pct}%` }}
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
          transition={{ duration: 0.22 }}
          onClick={onClose}
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-[#060812]/74 backdrop-blur-md"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={SPRING_BASE}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            className={`w-full ${maxWidthClass} liquid-glass liquid-glass-modal rounded-2xl p-5 sm:p-6 text-[#f4f6ff] relative overflow-hidden`}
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
