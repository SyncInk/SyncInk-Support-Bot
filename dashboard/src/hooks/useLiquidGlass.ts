"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  getSquircleOpticalMaps,
  liquidFilterRegistry,
  type LiquidTier,
} from "@/lib/liquid-optics";
import { useLiquid } from "@/components/liquid/LiquidProvider";

export interface UseLiquidGlassOptions {
  bezelWidth?: number;
  glassThickness?: number;
  ior?: number;
  borderRadius?: number;
  refraction?: boolean;
  magnetic?: number;
  priority?: 1 | 2 | 3;
  disabled?: boolean;
}

export interface UseLiquidGlassReturn {
  filterId: string;
  tier: LiquidTier;
  hasFilterSlot: boolean;
  inView: boolean;
  hovered: boolean;
  pressed: boolean;
  rimUrl: string;
  displacementUrl: string;
  backdropStyle: React.CSSProperties;
  bindPointer: {
    onPointerEnter: (e: React.PointerEvent<HTMLElement>) => void;
    onPointerMove: (e: React.PointerEvent<HTMLElement>) => void;
    onPointerLeave: (e?: React.PointerEvent<HTMLElement>) => void;
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => void;
    onPointerUp: (e?: React.PointerEvent<HTMLElement>) => void;
    onPointerCancel: () => void;
  };
}

/**
 * Core hook powering Apple-style optical Liquid Glass surfaces:
 * - Viewport gating via IntersectionObserver
 * - Runtime canvas convex squircle displacement + rim map via ResizeObserver (debounced 64ms)
 * - Smooth rAF lerp pointer light angle (--lx, --ly, --lg-angle) & magnetic offset <= 8px
 * - Press glass-thickening (scale multiplier) & specular brightening
 */
export function useLiquidGlass(
  ref: React.RefObject<HTMLElement | null>,
  opts: UseLiquidGlassOptions = {}
): UseLiquidGlassReturn {
  const rawId = useId();
  const filterId = useMemo(
    () => `lg-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`,
    [rawId]
  );

  const { tier, reducedMotion } = useLiquid();
  const [inView, setInView] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [pressed, setPressed] = useState(false);
  const [hasFilterSlot, setHasFilterSlot] = useState(false);
  const [dims, setDims] = useState<{ w: number; h: number; r: number }>({
    w: 240,
    h: 96,
    r: opts.borderRadius ?? 18,
  });

  const refractionEnabled =
    opts.refraction !== false && tier === 1 && !reducedMotion && !opts.disabled;

  // Debounced ResizeObserver for exact convex squircle geometry
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof window === "undefined" || tier === 3) return;

    let timer = 0;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width < 4 || rect.height < 4) return;
      const computedRadius = parseFloat(window.getComputedStyle(el).borderTopLeftRadius || "18");
      const nextR = Number.isFinite(opts.borderRadius)
        ? Number(opts.borderRadius)
        : Number.isFinite(computedRadius)
        ? computedRadius
        : 18;
      setDims((prev) =>
        Math.abs(prev.w - rect.width) < 6 &&
        Math.abs(prev.h - rect.height) < 6 &&
        Math.abs(prev.r - nextR) < 2
          ? prev
          : { w: rect.width, h: rect.height, r: nextR }
      );
    };

    measure();
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(() => {
        window.clearTimeout(timer);
        timer = window.setTimeout(measure, 64);
      });
      ro.observe(el);
    }

    return () => {
      window.clearTimeout(timer);
      ro?.disconnect();
    };
  }, [ref, tier, opts.borderRadius]);

  // Viewport IntersectionObserver so only visible glass surfaces hold optical maps / filters
  useEffect(() => {
    const el = ref.current;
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
      { rootMargin: "80px 0px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [ref]);

  // Build memoized canvas displacement & specular rim maps when visible
  const maps = useMemo(() => {
    if (tier === 3 || !inView) {
      return {
        displacementUrl: "",
        rimUrl: "",
        maxScale: 16,
      };
    }
    return getSquircleOpticalMaps({
      width: dims.w,
      height: dims.h,
      radius: dims.r,
      bezelWidth: opts.bezelWidth ?? 18,
      glassThickness: opts.glassThickness ?? 14,
      ior: opts.ior ?? 1.5,
    });
  }, [tier, inView, dims.w, dims.h, dims.r, opts.bezelWidth, opts.glassThickness, opts.ior]);

  // Register with global <= 6 refraction slot cap
  useEffect(() => {
    if (!refractionEnabled || !inView || !maps.displacementUrl) {
      liquidFilterRegistry.remove(filterId);
      setHasFilterSlot(false);
      return;
    }

    const syncSlot = () => {
      setHasFilterSlot(liquidFilterRegistry.isAllocated(filterId));
    };

    const unsub = liquidFilterRegistry.subscribe(syncSlot);
    liquidFilterRegistry.upsert({
      id: filterId,
      displacementUrl: maps.displacementUrl,
      width: dims.w,
      height: dims.h,
      baseScale: maps.maxScale,
      pressed,
      priority: opts.priority ?? 1,
      inView,
    });
    syncSlot();

    return () => {
      unsub();
      liquidFilterRegistry.remove(filterId);
    };
  }, [
    refractionEnabled,
    inView,
    maps.displacementUrl,
    maps.maxScale,
    filterId,
    dims.w,
    dims.h,
    pressed,
    opts.priority,
  ]);

  // Smooth rAF lerp for pointer lighting (--lx, --ly, --lg-angle) & magnetic translation <= 8px
  const targetRef = useRef({ lx: 28, ly: 22, mx: 0, my: 0, active: false });
  const currentRef = useRef({ lx: 28, ly: 22, mx: 0, my: 0 });
  const rafRef = useRef(0);

  const wakeLightLoop = () => {
    if (rafRef.current || tier === 3 || reducedMotion) return;
    const step = () => {
      const el = ref.current;
      if (!el) {
        rafRef.current = 0;
        return;
      }

      const tgt = targetRef.current;
      const cur = currentRef.current;
      const k = 0.18;

      cur.lx += (tgt.lx - cur.lx) * k;
      cur.ly += (tgt.ly - cur.ly) * k;
      cur.mx += (tgt.mx - cur.mx) * k;
      cur.my += (tgt.my - cur.my) * k;

      const angleDeg =
        (Math.atan2(cur.ly - 50, cur.lx - 50) * 180) / Math.PI + 90;

      el.style.setProperty("--lx", `${cur.lx.toFixed(2)}%`);
      el.style.setProperty("--ly", `${cur.ly.toFixed(2)}%`);
      el.style.setProperty("--lg-angle", `${angleDeg.toFixed(1)}deg`);
      el.style.setProperty("--lg-mx", `${cur.mx.toFixed(2)}px`);
      el.style.setProperty("--lg-my", `${cur.my.toFixed(2)}px`);

      const rem =
        Math.abs(tgt.lx - cur.lx) +
        Math.abs(tgt.ly - cur.ly) +
        Math.abs(tgt.mx - cur.mx) +
        Math.abs(tgt.my - cur.my);

      if (tgt.active || rem > 0.08) {
        rafRef.current = window.requestAnimationFrame(step);
      } else {
        rafRef.current = 0;
      }
    };
    rafRef.current = window.requestAnimationFrame(step);
  };

  useEffect(() => {
    return () => {
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const magneticPullMax = Math.min(8, Math.max(0, opts.magnetic ?? 0));

  const updatePointerTarget = (clientX: number, clientY: number) => {
    const el = ref.current;
    if (!el || tier === 3 || reducedMotion) return;
    const rect = el.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) return;

    const nx = (clientX - rect.left) / rect.width;
    const ny = (clientY - rect.top) / rect.height;
    const clampedX = Math.max(0, Math.min(1, nx));
    const clampedY = Math.max(0, Math.min(1, ny));

    const offX = (clampedX - 0.5) * 2;
    const offY = (clampedY - 0.5) * 2;

    targetRef.current = {
      lx: clampedX * 100,
      ly: clampedY * 100,
      mx: Math.max(-8, Math.min(8, offX * magneticPullMax)),
      my: Math.max(-8, Math.min(8, offY * magneticPullMax)),
      active: true,
    };
    wakeLightLoop();
  };

  const bindPointer = {
    onPointerEnter: (e: React.PointerEvent<HTMLElement>) => {
      setHovered(true);
      updatePointerTarget(e.clientX, e.clientY);
    },
    onPointerMove: (e: React.PointerEvent<HTMLElement>) => {
      updatePointerTarget(e.clientX, e.clientY);
    },
    onPointerLeave: () => {
      setHovered(false);
      setPressed(false);
      targetRef.current = { lx: 28, ly: 22, mx: 0, my: 0, active: false };
      wakeLightLoop();
    },
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
      setPressed(true);
      updatePointerTarget(e.clientX, e.clientY);
    },
    onPointerUp: () => {
      setPressed(false);
    },
    onPointerCancel: () => {
      setHovered(false);
      setPressed(false);
      targetRef.current = { lx: 28, ly: 22, mx: 0, my: 0, active: false };
      wakeLightLoop();
    },
  };

  const backdropStyle: React.CSSProperties = useMemo(() => {
    if (tier === 3) {
      return {};
    }
    if (tier === 1 && hasFilterSlot) {
      const filterStr = `url(#${filterId}) blur(3.5px) saturate(1.65) brightness(1.06)`;
      return {
        backdropFilter: filterStr,
        WebkitBackdropFilter: filterStr,
      };
    }
    // Tier 2 (Safari / Firefox) or beyond 6-filter viewport budget
    const blurSat = "blur(10px) saturate(1.6) brightness(1.05)";
    return {
      backdropFilter: blurSat,
      WebkitBackdropFilter: blurSat,
    };
  }, [tier, hasFilterSlot, filterId]);

  return {
    filterId,
    tier,
    hasFilterSlot,
    inView,
    hovered,
    pressed,
    rimUrl: maps.rimUrl,
    displacementUrl: maps.displacementUrl,
    backdropStyle,
    bindPointer,
  };
}
