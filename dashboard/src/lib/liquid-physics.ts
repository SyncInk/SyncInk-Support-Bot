/**
 * SyncInk Apple Liquid Glass — Real-Time Soft-Body Physics & Surface Tension Engine
 *
 * Manages continuous 2D spring-damper integration, magnetic cursor/touch attraction,
 * neighbor collision deformation (area-conserving squash & stretch), fluid displacement,
 * short-range surface-tension meniscus attraction, and damped surface ripples without
 * triggering React state re-renders during 60fps animation frames.
 */

export interface LiquidImpulse {
  x: number;
  y: number;
  vx: number;
  vy: number;
  strength: number;
  radius: number;
  bornAt: number;
}

export interface LiquidBodyConfig {
  id: string;
  element: HTMLElement;
  group?: string;
  magnetic?: boolean;
  magneticStrength?: number;
  magneticRange?: number;
  elastic?: boolean;
  stiffness?: number;
  damping?: number;
  mass?: number;
  collision?: boolean;
  surfaceTension?: number;
  maxShift?: number;
  draggable?: boolean;
  onMotionUpdate?: (state: LiquidBodyRuntime) => void;
}

export interface LiquidBodyRuntime {
  id: string;
  config: LiquidBodyConfig;
  /** Cached viewport-space center & bounds */
  cx: number;
  cy: number;
  width: number;
  height: number;
  /** Current elastic offset from rest position (px) */
  dx: number;
  dy: number;
  /** Velocity (px/s) */
  vx: number;
  vy: number;
  /** Area-conserving squash/stretch scale factors */
  sx: number;
  sy: number;
  /** Velocity-coupled shear skew (deg) */
  skewX: number;
  skewY: number;
  /** Local spotlight coords (-1..1 around element center) */
  localX: number;
  localY: number;
  /** Incident light angle toward pointer/neighbor (deg) */
  lightAngle: number;
  /** Intensity of magnetic / hover illumination (0..1) */
  glow: number;
  /** Meniscus surface-tension neighbor vector */
  mergeX: number;
  mergeY: number;
  mergeStrength: number;
  /** Pressed / hovered / dragged states */
  hovered: boolean;
  pressed: boolean;
  dragging: boolean;
  /** Active membrane ripples */
  lastRippleAt: number;
  lastRippleX: number;
  lastRippleY: number;
  rippleStrength: number;
  /** Accumulated collision energy for contact wave */
  lastCollisionAt: number;
}

const DEFAULT_STIFFNESS = 195;
const DEFAULT_DAMPING = 25.5;
const DEFAULT_MAX_SHIFT = 12;

class LiquidPhysicsEngine {
  private bodies = new Map<string, LiquidBodyRuntime>();
  private pointer = {
    x: -9999,
    y: -9999,
    smoothX: -9999,
    smoothY: -9999,
    vx: 0,
    vy: 0,
    active: false,
    down: false,
    isTouch: false,
    lastMoveAt: 0,
  };
  private scroll = {
    y: 0,
    vy: 0,
    lastY: 0,
  };
  private impulses: LiquidImpulse[] = [];
  private rafId: number | null = null;
  private lastTick = 0;
  private lastBoundsSync = 0;
  private reducedMotion = false;
  private globalListeners: Array<(impulses: LiquidImpulse[], pointer: { x: number; y: number; vx: number; vy: number; active: boolean }) => void> = [];
  private wakeUntil = 0;

  constructor() {
    if (typeof window !== "undefined") {
      this.setupGlobalEnvironment();
    }
  }

  private setupGlobalEnvironment() {
    const mq = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (mq) {
      this.reducedMotion = mq.matches;
      const onChange = (e: MediaQueryListEvent) => {
        this.reducedMotion = e.matches;
        if (e.matches) {
          this.resetAllBodies();
        }
      };
      mq.addEventListener?.("change", onChange);
    }

    this.scroll.y = window.scrollY || 0;
    this.scroll.lastY = this.scroll.y;

    const handlePointerMove = (e: PointerEvent) => {
      const now = performance.now();
      const dt = Math.max(8, now - (this.pointer.lastMoveAt || now));
      const nx = e.clientX;
      const ny = e.clientY;
      if (this.pointer.active) {
        const rawVx = ((nx - this.pointer.x) / dt) * 1000;
        const rawVy = ((ny - this.pointer.y) / dt) * 1000;
        this.pointer.vx = Math.max(-2400, Math.min(2400, this.pointer.vx * 0.45 + rawVx * 0.55));
        this.pointer.vy = Math.max(-2400, Math.min(2400, this.pointer.vy * 0.45 + rawVy * 0.55));
      } else {
        this.pointer.smoothX = nx;
        this.pointer.smoothY = ny;
      }
      this.pointer.x = nx;
      this.pointer.y = ny;
      this.pointer.active = true;
      this.pointer.isTouch = e.pointerType === "touch";
      this.pointer.lastMoveAt = now;

      // Update CSS root pointer vars cleanly for global ambient highlights
      document.documentElement.style.setProperty("--lg-cursor-x", `${nx}px`);
      document.documentElement.style.setProperty("--lg-cursor-y", `${ny}px`);

      this.wake(650);
    };

    const handlePointerDown = (e: PointerEvent) => {
      this.pointer.down = true;
      this.pointer.x = e.clientX;
      this.pointer.y = e.clientY;
      this.pointer.smoothX = e.clientX;
      this.pointer.smoothY = e.clientY;
      this.pointer.active = true;
      this.pointer.isTouch = e.pointerType === "touch";

      this.emitImpulse({
        x: e.clientX,
        y: e.clientY,
        vx: this.pointer.vx * 0.2,
        vy: this.pointer.vy * 0.2,
        strength: 1.0,
        radius: 170,
      });
      this.wake(900);
    };

    const handlePointerUp = () => {
      this.pointer.down = false;
      this.wake(750);
    };

    const handlePointerLeave = () => {
      this.pointer.active = false;
      this.pointer.down = false;
      this.wake(600);
    };

    const handleScroll = () => {
      const y = window.scrollY || 0;
      const dy = y - this.scroll.lastY;
      this.scroll.lastY = y;
      this.scroll.y = y;
      this.scroll.vy = Math.max(-1800, Math.min(1800, dy * 18));
      this.lastBoundsSync = 0; // force rect refresh on scroll
      this.wake(500);
    };

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    window.addEventListener("pointerdown", handlePointerDown, { passive: true });
    window.addEventListener("pointerup", handlePointerUp, { passive: true });
    window.addEventListener("pointercancel", handlePointerUp, { passive: true });
    document.addEventListener("mouseleave", handlePointerLeave, { passive: true });
    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener(
      "resize",
      () => {
        this.lastBoundsSync = 0;
        this.wake(400);
      },
      { passive: true }
    );
  }

  public isReducedMotion(): boolean {
    return this.reducedMotion;
  }

  public getPointer() {
    return this.pointer;
  }

  public subscribeAmbient(
    cb: (
      impulses: LiquidImpulse[],
      pointer: { x: number; y: number; vx: number; vy: number; active: boolean }
    ) => void
  ): () => void {
    this.globalListeners.push(cb);
    return () => {
      this.globalListeners = this.globalListeners.filter((fn) => fn !== cb);
    };
  }

  public emitImpulse(opts: {
    x: number;
    y: number;
    vx?: number;
    vy?: number;
    strength?: number;
    radius?: number;
  }) {
    if (this.reducedMotion) return;
    const now = performance.now();
    this.impulses.push({
      x: opts.x,
      y: opts.y,
      vx: opts.vx ?? 0,
      vy: opts.vy ?? 0,
      strength: Math.min(1.6, Math.max(0.15, opts.strength ?? 0.9)),
      radius: opts.radius ?? 150,
      bornAt: now,
    });
    if (this.impulses.length > 10) {
      this.impulses.shift();
    }

    // Propagate tactile ripple + fluid shock displacement into nearby registered bodies
    this.bodies.forEach((body) => {
      if (!body.width || !body.height) return;
      const rx = body.cx + body.dx - opts.x;
      const ry = body.cy + body.dy - opts.y;
      const dist = Math.hypot(rx, ry);
      const reach = (opts.radius ?? 150) + Math.max(body.width, body.height) * 0.55;
      if (dist < reach) {
        const falloff = 1 - dist / reach;
        const nx = dist > 0.01 ? rx / dist : 0;
        const ny = dist > 0.01 ? ry / dist : -1;
        const push = falloff * (opts.strength ?? 0.9) * 140;
        if (body.config.elastic !== false) {
          body.vx += nx * push;
          body.vy += ny * push;
        }
        // Trigger local surface ripple centered at hit position
        const relX = Math.max(0, Math.min(100, ((opts.x - (body.cx - body.width * 0.5)) / Math.max(1, body.width)) * 100));
        const relY = Math.max(0, Math.min(100, ((opts.y - (body.cy - body.height * 0.5)) / Math.max(1, body.height)) * 100));
        body.lastRippleAt = now;
        body.lastRippleX = relX;
        body.lastRippleY = relY;
        body.rippleStrength = Math.max(body.rippleStrength, falloff * (opts.strength ?? 0.9));
      }
    });

    this.wake(950);
  }

  public registerBody(config: LiquidBodyConfig): () => void {
    const rect = config.element.getBoundingClientRect();
    const runtime: LiquidBodyRuntime = {
      id: config.id,
      config,
      cx: rect.left + rect.width * 0.5,
      cy: rect.top + rect.height * 0.5,
      width: rect.width,
      height: rect.height,
      dx: 0,
      dy: 0,
      vx: 0,
      vy: 0,
      sx: 1,
      sy: 1,
      skewX: 0,
      skewY: 0,
      localX: 0.5,
      localY: 0.18,
      lightAngle: 135,
      glow: 0,
      mergeX: 0,
      mergeY: 0,
      mergeStrength: 0,
      hovered: false,
      pressed: false,
      dragging: false,
      lastRippleAt: 0,
      lastRippleX: 50,
      lastRippleY: 50,
      rippleStrength: 0,
      lastCollisionAt: 0,
    };

    this.bodies.set(config.id, runtime);
    this.applyBodyStyles(runtime, performance.now());

    return () => {
      this.bodies.delete(config.id);
    };
  }

  public setBodyState(
    id: string,
    patch: Partial<
      Pick<
        LiquidBodyRuntime,
        "hovered" | "pressed" | "dragging" | "dx" | "dy" | "vx" | "vy" | "lastRippleAt" | "lastRippleX" | "lastRippleY" | "rippleStrength"
      >
    >
  ) {
    const body = this.bodies.get(id);
    if (!body) return;
    Object.assign(body, patch);
    this.wake(850);
  }

  public getBody(id: string): LiquidBodyRuntime | undefined {
    return this.bodies.get(id);
  }

  public getGroupBodies(group: string): LiquidBodyRuntime[] {
    const list: LiquidBodyRuntime[] = [];
    this.bodies.forEach((b) => {
      if (b.config.group === group) list.push(b);
    });
    return list;
  }

  public wake(durationMs = 700) {
    if (this.reducedMotion || typeof window === "undefined") return;
    const until = performance.now() + durationMs;
    if (until > this.wakeUntil) this.wakeUntil = until;
    if (this.rafId === null) {
      this.lastTick = performance.now();
      this.rafId = requestAnimationFrame(this.step);
    }
  }

  private resetAllBodies() {
    this.bodies.forEach((body) => {
      body.dx = 0;
      body.dy = 0;
      body.vx = 0;
      body.vy = 0;
      body.sx = 1;
      body.sy = 1;
      body.skewX = 0;
      body.skewY = 0;
      body.glow = 0;
      body.mergeX = 0;
      body.mergeY = 0;
      body.mergeStrength = 0;
      body.rippleStrength = 0;
      this.applyBodyStyles(body, performance.now());
    });
  }

  private syncBoundingBoxes(now: number) {
    // Re-read rects periodically (every ~90ms while active, or after scroll/resize)
    if (now - this.lastBoundsSync < 90) return;
    this.lastBoundsSync = now;
    this.bodies.forEach((body) => {
      const el = body.config.element;
      if (!el.isConnected) return;
      const rect = el.getBoundingClientRect();
      // Recover untransformed rest dimensions and center coordinates
      const curSx = body.sx || 1;
      const curSy = body.sy || 1;
      body.width = rect.width / curSx;
      body.height = rect.height / curSy;
      body.cx = rect.left + rect.width * 0.5 - body.dx;
      body.cy = rect.top + rect.height * 0.5 - body.dy;
    });
  }

  private step = (now: number) => {
    const rawDt = (now - this.lastTick) / 1000;
    this.lastTick = now;
    const dt = Math.min(0.032, Math.max(0.004, rawDt || 0.016));

    // Expire impulses older than 1.4s
    this.impulses = this.impulses.filter((imp) => now - imp.bornAt < 1400);

    // Smooth pointer inertia
    if (this.pointer.active) {
      const lerp = 1 - Math.exp(-22 * dt);
      this.pointer.smoothX += (this.pointer.x - this.pointer.smoothX) * lerp;
      this.pointer.smoothY += (this.pointer.y - this.pointer.smoothY) * lerp;
    }
    this.pointer.vx *= Math.exp(-9 * dt);
    this.pointer.vy *= Math.exp(-9 * dt);
    this.scroll.vy *= Math.exp(-8 * dt);

    this.syncBoundingBoxes(now);

    const activeBodies = Array.from(this.bodies.values()).filter(
      (b) => b.width > 0 && b.height > 0 && b.config.element.isConnected
    );

    // Reset per-frame merge vectors
    for (const b of activeBodies) {
      b.mergeX = 0;
      b.mergeY = 0;
      b.mergeStrength = 0;
    }

    // 1. Pairwise collision deformation, fluid displacement & surface tension between nearby glass elements
    const n = activeBodies.length;
    for (let i = 0; i < n; i++) {
      const a = activeBodies[i];
      if (a.config.collision === false && !a.config.surfaceTension) continue;
      const ax = a.cx + a.dx;
      const ay = a.cy + a.dy;

      // Only run full interaction against elements in viewport vicinity
      if (ay + a.height < -120 || ay - a.height > window.innerHeight + 120) continue;

      for (let j = i + 1; j < n; j++) {
        const b = activeBodies[j];
        if (b.config.collision === false && !b.config.surfaceTension) continue;

        // Same group gets stronger surface-tension meniscus interactions; cross-group gets collision only if overlapping
        const sameGroup = Boolean(a.config.group && a.config.group === b.config.group);
        const bx = b.cx + b.dx;
        const by = b.cy + b.dy;

        const halfW = (a.width + b.width) * 0.5;
        const halfH = (a.height + b.height) * 0.5;
        const sepX = bx - ax;
        const sepY = by - ay;
        const gapX = Math.abs(sepX) - halfW;
        const gapY = Math.abs(sepY) - halfH;

        const tensionRange = sameGroup ? 48 : 16;
        if (gapX > tensionRange || gapY > tensionRange) continue;

        const dist = Math.hypot(sepX, sepY) || 0.001;
        const nx = sepX / dist;
        const ny = sepY / dist;

        // Overlap along minimum penetration axis -> Collision deformation & fluid displacement
        if (gapX < 2 && gapY < 2 && a.config.collision !== false && b.config.collision !== false) {
          const pen = Math.min(-gapX + 2, -gapY + 2);
          const overlapNorm = Math.min(1, pen / 28);
          const push = overlapNorm * 460;

          if (!a.dragging) {
            a.vx -= nx * push * dt;
            a.vy -= ny * push * dt;
          }
          if (!b.dragging) {
            b.vx += nx * push * dt;
            b.vy += ny * push * dt;
          }

          // Contact ripple when freshly colliding
          if (now - a.lastCollisionAt > 180) {
            a.lastCollisionAt = now;
            b.lastCollisionAt = now;
            const contactX = (ax + bx) * 0.5;
            const contactY = (ay + by) * 0.5;
            a.lastRippleAt = now;
            a.lastRippleX = nx > 0 ? 92 : 8;
            a.lastRippleY = ny > 0 ? 85 : 15;
            a.rippleStrength = Math.max(a.rippleStrength, 0.55 * overlapNorm + 0.25);

            b.lastRippleAt = now;
            b.lastRippleX = nx > 0 ? 8 : 92;
            b.lastRippleY = ny > 0 ? 15 : 85;
            b.rippleStrength = Math.max(b.rippleStrength, 0.55 * overlapNorm + 0.25);

            this.impulses.push({
              x: contactX,
              y: contactY,
              vx: nx * 60,
              vy: ny * 60,
              strength: 0.45 * overlapNorm + 0.15,
              radius: 110,
              bornAt: now,
            });
          }

          // Surface compression along collision axis
          const tensionPull = Math.min(0.9, overlapNorm * 0.85);
          a.mergeX += nx * tensionPull;
          a.mergeY += ny * tensionPull;
          a.mergeStrength = Math.max(a.mergeStrength, tensionPull);
          b.mergeX -= nx * tensionPull;
          b.mergeY -= ny * tensionPull;
          b.mergeStrength = Math.max(b.mergeStrength, tensionPull);
        } else if (sameGroup && (a.hovered || b.hovered || a.dragging || b.dragging || a.pressed || b.pressed)) {
          // Non-overlapping close neighbor: gentle liquid meniscus pull (surface tension)
          const edgeGap = Math.max(gapX, gapY, 0);
          const prox = Math.max(0, 1 - edgeGap / tensionRange);
          const pullStrength = (a.config.surfaceTension ?? 0.35) * prox;
          if (!a.dragging && b.hovered) {
            a.vx += nx * pullStrength * 95 * dt;
            a.vy += ny * pullStrength * 95 * dt;
          }
          if (!b.dragging && a.hovered) {
            b.vx -= nx * pullStrength * 95 * dt;
            b.vy -= ny * pullStrength * 95 * dt;
          }
          a.mergeX += nx * prox * 0.65;
          a.mergeY += ny * prox * 0.65;
          a.mergeStrength = Math.max(a.mergeStrength, prox * 0.72);
          b.mergeX -= nx * prox * 0.65;
          b.mergeY -= ny * prox * 0.65;
          b.mergeStrength = Math.max(b.mergeStrength, prox * 0.72);
        }
      }
    }

    // 2. Single-body integration (Magnetic field, scroll inertia, spring return, anisotropic elastic deformation)
    let totalEnergy = 0;

    for (const body of activeBodies) {
      const cfg = body.config;
      const inView = body.cy + body.height > -160 && body.cy - body.height < window.innerHeight + 160;
      if (!inView && Math.abs(body.dx) < 0.05 && Math.abs(body.dy) < 0.05) {
        continue;
      }

      const mass = cfg.mass ?? 1;
      const k = cfg.stiffness ?? DEFAULT_STIFFNESS;
      const c = cfg.damping ?? DEFAULT_DAMPING;
      const maxShift = cfg.maxShift ?? DEFAULT_MAX_SHIFT;

      // Magnetic attraction toward cursor / finger
      let targetGlow = body.hovered || body.dragging ? 0.92 : 0;
      if (this.pointer.active && cfg.magnetic !== false) {
        const px = this.pointer.smoothX;
        const py = this.pointer.smoothY;
        const curX = body.cx + body.dx;
        const curY = body.cy + body.dy;
        const dxp = px - curX;
        const dyp = py - curY;
        const dist = Math.hypot(dxp, dyp);
        const range = cfg.magneticRange ?? Math.max(body.width, body.height) * 0.7 + 90;

        // Compute normalized local highlight coordinates inside element box
        const lx = (px - (curX - body.width * 0.5)) / Math.max(1, body.width);
        const ly = (py - (curY - body.height * 0.5)) / Math.max(1, body.height);
        body.localX += (Math.max(-0.4, Math.min(1.4, lx)) - body.localX) * Math.min(1, 16 * dt);
        body.localY += (Math.max(-0.4, Math.min(1.4, ly)) - body.localY) * Math.min(1, 16 * dt);

        // Rotate Fresnel specular edge angle smoothly toward active cursor/touch light source
        const angleRad = Math.atan2(dyp, dxp);
        const targetAngle = (angleRad * 180) / Math.PI + 90;
        let angleDiff = ((targetAngle - body.lightAngle + 540) % 360) - 180;
        body.lightAngle += angleDiff * Math.min(1, 12 * dt);

        if (dist < range) {
          const proximity = 1 - dist / range;
          const easeProx = proximity * proximity;
          targetGlow = Math.max(targetGlow, easeProx * 0.85);

          if (!body.dragging && (cfg.magneticStrength ?? 0.16) > 0) {
            const strength = (cfg.magneticStrength ?? 0.16) * (body.hovered ? 1.25 : 0.72);
            const pullFx = Math.max(-maxShift, Math.min(maxShift, dxp * strength)) - body.dx;
            const pullFy = Math.max(-maxShift, Math.min(maxShift, dyp * strength)) - body.dy;
            body.vx += (pullFx * k * 0.38) * dt;
            body.vy += (pullFy * k * 0.38) * dt;
          }
        }
      } else {
        body.localX += (0.5 - body.localX) * Math.min(1, 6 * dt);
        body.localY += (0.18 - body.localY) * Math.min(1, 6 * dt);
      }

      body.glow += (targetGlow - body.glow) * Math.min(1, 10 * dt);

      // Hookean spring return + viscous damping (when not actively dragged)
      if (!body.dragging && cfg.elastic !== false) {
        const scrollLagY = Math.max(-180, Math.min(180, this.scroll.vy * 0.045));
        const springFx = -k * body.dx - c * body.vx;
        const springFy = -k * body.dy - c * body.vy + scrollLagY;

        body.vx += (springFx / mass) * dt;
        body.vy += (springFy / mass) * dt;
        body.dx += body.vx * dt;
        body.dy += body.vy * dt;

        // Soft containment
        if (Math.abs(body.dx) > maxShift * 1.6) {
          body.dx = Math.sign(body.dx) * maxShift * 1.6;
          body.vx *= 0.5;
        }
        if (Math.abs(body.dy) > maxShift * 1.6) {
          body.dy = Math.sign(body.dy) * maxShift * 1.6;
          body.vy *= 0.5;
        }
      }

      // Compute anisotropic liquid squash & stretch aligned with velocity, press & collision axis
      const speed = Math.hypot(body.vx, body.vy);
      const speedNorm = Math.min(0.065, speed / 3400);
      const vxBias = speed > 1 ? Math.abs(body.vx) / speed : 0.5;
      const vyBias = 1 - vxBias;

      let targetSx = 1 + speedNorm * (vxBias - 0.35);
      let targetSy = 1 + speedNorm * (vyBias - 0.35);

      if (body.pressed) {
        targetSx *= 0.968;
        targetSy *= 0.962;
      } else if (body.hovered) {
        targetSx *= 1.012;
        targetSy *= 1.012;
      }

      // Collision / surface-tension directional squish (bulge perpendicular to contact axis!)
      if (body.mergeStrength > 0.02) {
        const mxAbs = Math.abs(body.mergeX);
        const myAbs = Math.abs(body.mergeY);
        const compress = Math.min(0.065, body.mergeStrength * 0.055);
        if (mxAbs >= myAbs) {
          targetSx -= compress;
          targetSy += compress * 0.82;
        } else {
          targetSy -= compress;
          targetSx += compress * 0.82;
        }
      }

      const morphLerp = Math.min(1, 20 * dt);
      body.sx += (targetSx - body.sx) * morphLerp;
      body.sy += (targetSy - body.sy) * morphLerp;

      const targetSkewX = Math.max(-2.2, Math.min(2.2, (body.vx * 0.0045) + body.mergeY * 0.9));
      const targetSkewY = Math.max(-2.2, Math.min(2.2, (body.vy * 0.0045) + body.mergeX * 0.9));
      body.skewX += (targetSkewX - body.skewX) * morphLerp;
      body.skewY += (targetSkewY - body.skewY) * morphLerp;

      // Decay ripple envelope smoothly
      if (body.rippleStrength > 0.005) {
        body.rippleStrength *= Math.exp(-3.4 * dt);
      } else {
        body.rippleStrength = 0;
      }

      this.applyBodyStyles(body, now);
      cfg.onMotionUpdate?.(body);

      totalEnergy +=
        Math.abs(body.vx) +
        Math.abs(body.vy) +
        Math.abs(body.dx) * 8 +
        Math.abs(body.dy) * 8 +
        body.rippleStrength * 30 +
        Math.abs(body.sx - 1) * 120;
    }

    // Notify ambient canvas & metaball groups
    for (const cb of this.globalListeners) {
      cb(this.impulses, {
        x: this.pointer.smoothX,
        y: this.pointer.smoothY,
        vx: this.pointer.vx,
        vy: this.pointer.vy,
        active: this.pointer.active,
      });
    }

    const pointerSpeed = Math.hypot(this.pointer.vx, this.pointer.vy);
    const keepAwake =
      now < this.wakeUntil ||
      this.impulses.length > 0 ||
      this.pointer.down ||
      pointerSpeed > 4 ||
      Math.abs(this.scroll.vy) > 4 ||
      totalEnergy > 0.35;

    if (keepAwake) {
      this.rafId = requestAnimationFrame(this.step);
    } else {
      this.rafId = null;
    }
  };

  private applyBodyStyles(body: LiquidBodyRuntime, now: number) {
    const el = body.config.element;
    if (!el.isConnected) return;

    const rippleAge = body.lastRippleAt ? Math.min(1, (now - body.lastRippleAt) / 680) : 1;

    el.style.setProperty("--lg-dx", `${body.dx.toFixed(2)}px`);
    el.style.setProperty("--lg-dy", `${body.dy.toFixed(2)}px`);
    el.style.setProperty("--lg-sx", body.sx.toFixed(4));
    el.style.setProperty("--lg-sy", body.sy.toFixed(4));
    el.style.setProperty("--lg-skew-x", `${body.skewX.toFixed(2)}deg`);
    el.style.setProperty("--lg-skew-y", `${body.skewY.toFixed(2)}deg`);
    el.style.setProperty("--lg-lx", `${(body.localX * 100).toFixed(1)}%`);
    el.style.setProperty("--lg-ly", `${(body.localY * 100).toFixed(1)}%`);
    el.style.setProperty("--lg-angle", `${body.lightAngle.toFixed(1)}deg`);
    el.style.setProperty("--lg-glow", body.glow.toFixed(3));
    el.style.setProperty("--lg-merge-x", `${(body.mergeX * 5).toFixed(2)}px`);
    el.style.setProperty("--lg-merge-y", `${(body.mergeY * 5).toFixed(2)}px`);
    el.style.setProperty("--lg-merge", body.mergeStrength.toFixed(3));
    el.style.setProperty("--lg-ripple-x", `${body.lastRippleX.toFixed(1)}%`);
    el.style.setProperty("--lg-ripple-y", `${body.lastRippleY.toFixed(1)}%`);
    el.style.setProperty("--lg-ripple-s", body.rippleStrength.toFixed(3));
    el.style.setProperty("--lg-ripple-p", rippleAge.toFixed(3));
  }
}

export const liquidEngine = new LiquidPhysicsEngine();
