/**
 * SyncInk Real Liquid Glass — Multi-Surface Rounded-Rect Physics & Optical Bridging Engine
 *
 * Manages:
 * - Static layout anchors with zero-reflow arithmetic scroll projection
 * - Cursor & touch hover reflection tracking + facing-boundary capillary attraction
 * - True multi-box dragging (threshold-guarded so clicks & inputs stay crisp)
 * - Pairwise approach -> boundary deformation -> smooth liquid bridge -> collision transfer -> damped separation
 * - Expanding Gaussian click/tap ripples & damped press compression bounce
 * - Strict zero-motion idle sleep when nobody is interacting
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
  tier?: "page" | "chrome";
  renderBackend?: "webgl" | "css";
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
  tier: "page" | "chrome";
  renderBackend: "webgl" | "css";
  nestDepth: number;
  groupHash: number;
  /** Document-space rest center (or viewport center if fixed/sticky) */
  docCx: number;
  docCy: number;
  isFixed: boolean;
  /** Viewport-space current center & dimensions */
  cx: number;
  cy: number;
  width: number;
  height: number;
  cornerRadius: number;
  /** Elastic spring displacement from rest layout position (px) */
  dx: number;
  dy: number;
  /** Velocity (px/s) */
  vx: number;
  vy: number;
  /** Area-conserving contact compression factors for shader only (NEVER warps DOM text!) */
  sx: number;
  sy: number;
  /** Damped press scale pulse */
  pressScale: number;
  lastPressAt: number;
  /** Local optical reflection coords (-1..1) & Fresnel light angle */
  localX: number;
  localY: number;
  lightAngle: number;
  glow: number;
  /** Boundary deformation vector toward approaching/touching neighbor */
  mergeX: number;
  mergeY: number;
  mergeStrength: number;
  /** 0 when completely idle; >0 when displaced, pressed, dragged, or bridging */
  interactWeight: number;
  hovered: boolean;
  pressed: boolean;
  dragging: boolean;
  lastRippleAt: number;
  lastRippleX: number;
  lastRippleY: number;
  rippleStrength: number;
  lastCollisionAt: number;
  lastSyncedScrollY: number;
  dirtyMeasure: boolean;
  lastCssSignature: string;
}

export type GlobalLiquidListener = (
  impulses: LiquidImpulse[],
  pointer: { x: number; y: number; vx: number; vy: number; active: boolean }
) => void;

const DEFAULT_STIFFNESS = 220;
const DEFAULT_DAMPING = 26.0; // Near-critical smooth viscous damping (zeta ~ 0.88)
const DEFAULT_MAX_SHIFT = 96;

function hashGroup(group?: string): number {
  if (!group) return 0;
  let h = 2166136261;
  for (let i = 0; i < group.length; i++) {
    h ^= group.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 997) + 1;
}

function readElementGeometry(el: HTMLElement) {
  const rect = el.getBoundingClientRect();
  const cs = window.getComputedStyle(el);
  const tl = parseFloat(cs.borderTopLeftRadius) || 14;
  const isFixed = cs.position === "fixed" || cs.position === "sticky" || Boolean(el.closest("header, [role='dialog'], .liquid-glass-modal"));
  const tier: "page" | "chrome" =
    el.closest("header, [role='dialog'], .liquid-glass-dropdown, .liquid-glass-modal") ||
    cs.position === "fixed"
      ? "chrome"
      : "page";
  let nestDepth = 0;
  let parent = el.parentElement;
  while (parent) {
    if (
      parent.classList.contains("liquid-glass") ||
      parent.classList.contains("glass-panel") ||
      parent.classList.contains("glass-card") ||
      parent.classList.contains("mk-card") ||
      parent.classList.contains("mk-panel") ||
      parent.classList.contains("section-card") ||
      parent.classList.contains("panel-card")
    ) {
      nestDepth = 1;
      break;
    }
    parent = parent.parentElement;
  }
  const scrollX = window.scrollX || 0;
  const scrollY = window.scrollY || 0;
  return {
    cx: rect.left + rect.width * 0.5,
    cy: rect.top + rect.height * 0.5,
    docCx: rect.left + rect.width * 0.5 + (isFixed ? 0 : scrollX),
    docCy: rect.top + rect.height * 0.5 + (isFixed ? 0 : scrollY),
    width: rect.width,
    height: rect.height,
    cornerRadius: Math.min(tl, Math.min(rect.width, rect.height) * 0.5),
    isFixed,
    tier,
    nestDepth,
  };
}

class LiquidPhysicsEngine {
  private bodies = new Map<string, LiquidBodyRuntime>();
  private elementSet = new WeakSet<HTMLElement>();
  private impulses: LiquidImpulse[] = [];
  private globalListeners = new Set<GlobalLiquidListener>();
  private glRenderListeners = new Set<(fromStep?: boolean) => void>();
  private rafId: number | null = null;
  private lastTick = 0;
  private wakeUntil = 0;
  private reducedMotion = false;
  private boundsDirty = false;
  private lastDragEndAt = 0;

  private pointer = {
    x: -9999,
    y: -9999,
    vx: 0,
    vy: 0,
    active: false,
    down: false,
  };

  private dragState: {
    body: LiquidBodyRuntime;
    startX: number;
    startY: number;
    origDx: number;
    origDy: number;
    moved: boolean;
    pointerId: number;
    pointerType: string;
  } | null = null;

  constructor() {
    if (typeof window !== "undefined") {
      this.setupGlobalListeners();
    }
  }

  private setupGlobalListeners() {
    const mq = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (mq) {
      this.reducedMotion = mq.matches;
      const onChange = (e: MediaQueryListEvent) => {
        this.reducedMotion = e.matches;
        if (e.matches) this.resetAllBodies();
      };
      mq.addEventListener?.("change", onChange);
    }

    const handlePointerMove = (e: PointerEvent) => {
      const px = e.clientX;
      const py = e.clientY;
      this.pointer.x = px;
      this.pointer.y = py;
      this.pointer.active = e.pointerType !== "touch" || this.pointer.down;

      // Active drag handling (guarded against accidental touch scroll hijack)
      if (this.dragState && this.dragState.pointerId === e.pointerId) {
        const ds = this.dragState;
        const deltaX = px - ds.startX;
        const deltaY = py - ds.startY;
        const moveDist = Math.hypot(deltaX, deltaY);

        if (!ds.moved && moveDist > 8) {
          // On touch screens, if the gesture is primarily vertical, yield cleanly to native scroll
          if (ds.pointerType === "touch" && Math.abs(deltaY) > Math.abs(deltaX) * 1.25) {
            ds.body.pressed = false;
            ds.body.dragging = false;
            ds.body.config.element.classList.remove("lg-dragging-active");
            this.dragState = null;
            this.wake(450);
            return;
          }
          ds.moved = true;
          ds.body.dragging = true;
          ds.body.config.element.classList.add("lg-dragging-active");
        }

        if (ds.moved && !this.reducedMotion) {
          const maxShift = ds.body.config.maxShift ?? DEFAULT_MAX_SHIFT;
          const nextDx = Math.max(-maxShift, Math.min(maxShift, ds.origDx + deltaX));
          const nextDy = Math.max(-maxShift * 0.68, Math.min(maxShift * 0.68, ds.origDy + deltaY));
          ds.body.vx = (nextDx - ds.body.dx) * 20;
          ds.body.vy = (nextDy - ds.body.dy) * 20;
          ds.body.dx = nextDx;
          ds.body.dy = nextDy;
          this.wake(900);
          return;
        }
      }

      if (e.pointerType === "touch" && !this.pointer.down) return;

      // Check hovered element & wake only for optical highlight tracking (never fuses adjacent cards!)
      const targetEl = document.elementFromPoint(px, py) as HTMLElement | null;
      let hitBody: LiquidBodyRuntime | null = null;
      this.bodies.forEach((b) => {
        const isHit = Boolean(targetEl && (targetEl === b.config.element || b.config.element.contains(targetEl)));
        if (b.hovered !== isHit) {
          b.hovered = isHit;
          if (isHit) {
            this.refreshBodyRect(b);
          }
          this.wake(420);
        }
        if (isHit) hitBody = b;
      });

      if (hitBody) {
        this.wake(320);
      }
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === "mouse") return;
      this.pointer.down = true;
      this.pointer.x = e.clientX;
      this.pointer.y = e.clientY;
      this.pointer.active = true;

      const rawTarget = e.target as HTMLElement | null;
      const isFormControl = Boolean(
        rawTarget?.closest("input, textarea, select, option, [contenteditable='true'], [data-no-drag]")
      );

      // Find innermost registered body under pointer
      let chosen: LiquidBodyRuntime | null = null;
      let smallestArea = Infinity;
      this.bodies.forEach((b) => {
        const el = b.config.element;
        if (el === rawTarget || el.contains(rawTarget)) {
          this.refreshBodyRect(b);
          const area = b.width * b.height;
          if (area < smallestArea) {
            smallestArea = area;
            chosen = b;
          }
        }
      });

      if (chosen && !this.reducedMotion) {
        const b = chosen as LiquidBodyRuntime;
        b.pressed = true;
        b.lastPressAt = performance.now();
        this.emitImpulse({
          x: e.clientX,
          y: e.clientY,
          strength: 0.85,
          radius: Math.max(85, Math.min(185, Math.max(b.width, b.height) * 0.6)),
        });

        // Only explicitly draggable bodies initiate drag (buttons & panels stay planted!)
        if (b.config.draggable === true && !isFormControl) {
          this.dragState = {
            body: b,
            startX: e.clientX,
            startY: e.clientY,
            origDx: b.dx,
            origDy: b.dy,
            moved: false,
            pointerId: e.pointerId,
            pointerType: e.pointerType,
          };
        }
        this.wake(900);
      }
    };

    const releaseDragAndPress = () => {
      this.pointer.down = false;
      if (this.dragState) {
        const { body, moved } = this.dragState;
        body.pressed = false;
        body.dragging = false;
        body.config.element.classList.remove("lg-dragging-active");
        if (moved) {
          this.lastDragEndAt = performance.now();
          body.vx = Math.max(-720, Math.min(720, body.vx * 0.55));
          body.vy = Math.max(-560, Math.min(560, body.vy * 0.55));
        }
        this.dragState = null;
        this.wake(1000);
      }
      this.bodies.forEach((b) => {
        if (b.pressed || b.dragging) {
          b.pressed = false;
          b.dragging = false;
          b.config.element.classList.remove("lg-dragging-active");
          this.wake(650);
        }
      });
    };

    const handleClickCapture = (e: MouseEvent) => {
      // If user just finished dragging a showcase card (>8px), suppress accidental click navigation once
      if (performance.now() - this.lastDragEndAt < 140) {
        this.lastDragEndAt = 0;
        e.preventDefault();
        e.stopPropagation();
      }
    };

    const handleScroll = () => {
      // Live viewport projection -> synchronous WebGL2 repaint + brief inertia sync
      this.syncViewportFromScroll();
      this.notifyGlCanvas();
      if (this.hasWebglBodies()) {
        this.wake(160);
      }
    };

    let resizeTimer = 0;
    const handleResize = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        this.invalidateBounds();
        this.notifyGlCanvas();
      }, 120);
    };

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    window.addEventListener("pointerdown", handlePointerDown, { passive: true });
    window.addEventListener("pointerup", releaseDragAndPress, { passive: true });
    window.addEventListener("pointercancel", releaseDragAndPress, { passive: true });
    window.addEventListener("blur", releaseDragAndPress, { passive: true });
    window.addEventListener("click", handleClickCapture, true);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) releaseDragAndPress();
    });
    document.addEventListener("mouseleave", () => {
      this.pointer.active = false;
      this.bodies.forEach((b) => {
        if (b.hovered) {
          b.hovered = false;
          this.wake(350);
        }
      });
    });
    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("resize", handleResize, { passive: true });
  }

  public isReducedMotion(): boolean {
    return this.reducedMotion;
  }

  public subscribeAmbient(fn: GlobalLiquidListener): () => void {
    this.globalListeners.add(fn);
    return () => this.globalListeners.delete(fn);
  }

  public subscribeGlRender(fn: (fromStep?: boolean) => void): () => void {
    this.glRenderListeners.add(fn);
    return () => this.glRenderListeners.delete(fn);
  }

  public notifyGlCanvas(fromStep = false) {
    this.glRenderListeners.forEach((fn) => fn(fromStep));
  }

  public invalidateBounds() {
    this.boundsDirty = true;
    this.bodies.forEach((b) => {
      b.dirtyMeasure = true;
    });
  }

  public hasBoundElement(el: HTMLElement): boolean {
    return this.elementSet.has(el);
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
      strength: opts.strength ?? 0.9,
      radius: opts.radius ?? 140,
      bornAt: now,
    });
    if (this.impulses.length > 8) {
      this.impulses.shift();
    }

    // Trigger local ripple envelope on bodies near impact
    this.bodies.forEach((body) => {
      if (!body.width || !body.height) return;
      const rx = body.cx + body.dx - opts.x;
      const ry = body.cy + body.dy - opts.y;
      const dist = Math.hypot(rx, ry);
      const reach = (opts.radius ?? 140) + Math.max(body.width, body.height) * 0.5;
      if (dist < reach) {
        const falloff = 1 - dist / reach;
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

  private refreshBodyRect(body: LiquidBodyRuntime) {
    if (!body.config.element.isConnected) return;
    const g = readElementGeometry(body.config.element);
    // Recover untransformed layout coords by subtracting active spring displacement dx/dy
    body.width = g.width;
    body.height = g.height;
    body.cornerRadius = g.cornerRadius;
    body.isFixed = g.isFixed;
    body.tier = body.config.tier ?? g.tier;
    body.nestDepth = g.nestDepth;
    body.docCx = g.docCx - body.dx;
    body.docCy = g.docCy - body.dy;
    body.cx = g.cx - body.dx;
    body.cy = g.cy - body.dy;
    body.lastSyncedScrollY = window.scrollY || 0;
    body.dirtyMeasure = false;
  }

  private syncViewportFromScroll() {
    const sy = window.scrollY || 0;
    const sx = window.scrollX || 0;
    this.bodies.forEach((b) => {
      if (!b.config.element.isConnected) return;
      if (b.dirtyMeasure) {
        this.refreshBodyRect(b);
      } else if (!b.isFixed) {
        b.cx = b.docCx - sx;
        b.cy = b.docCy - sy;
        b.lastSyncedScrollY = sy;
      }
    });
  }

  public registerBody(config: LiquidBodyConfig): () => void {
    const g = readElementGeometry(config.element);
    this.elementSet.add(config.element);

    const runtime: LiquidBodyRuntime = {
      id: config.id,
      config,
      tier: config.tier ?? g.tier,
      renderBackend: config.renderBackend ?? "webgl",
      nestDepth: g.nestDepth,
      groupHash: hashGroup(config.group),
      docCx: g.docCx,
      docCy: g.docCy,
      isFixed: g.isFixed,
      cx: g.cx,
      cy: g.cy,
      width: g.width,
      height: g.height,
      cornerRadius: g.cornerRadius,
      dx: 0,
      dy: 0,
      vx: 0,
      vy: 0,
      sx: 1,
      sy: 1,
      pressScale: 1,
      lastPressAt: 0,
      localX: 0,
      localY: -0.4,
      lightAngle: 138,
      glow: 0,
      mergeX: 0,
      mergeY: 0,
      mergeStrength: 0,
      interactWeight: 0,
      hovered: false,
      pressed: false,
      dragging: false,
      lastRippleAt: 0,
      lastRippleX: 50,
      lastRippleY: 50,
      rippleStrength: 0,
      lastCollisionAt: 0,
      lastSyncedScrollY: window.scrollY || 0,
      dirtyMeasure: false,
      lastCssSignature: "",
    };

    this.bodies.set(config.id, runtime);
    this.applyBodyStyles(runtime, performance.now());
    this.notifyGlCanvas();

    return () => {
      this.bodies.delete(config.id);
      this.elementSet.delete(config.element);
      delete config.element.dataset.lgGl;
      this.notifyGlCanvas();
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
    if (patch.pressed) body.lastPressAt = performance.now();
    this.wake(750);
  }

  public wake(durationMs = 600) {
    if (this.reducedMotion || typeof window === "undefined") return;
    const until = performance.now() + durationMs;
    if (until > this.wakeUntil) this.wakeUntil = until;
    if (this.rafId === null) {
      this.lastTick = performance.now();
      this.rafId = requestAnimationFrame(this.step);
    }
  }

  private resetAllBodies() {
    this.dragState = null;
    this.bodies.forEach((body) => {
      body.dx = 0;
      body.dy = 0;
      body.vx = 0;
      body.vy = 0;
      body.sx = 1;
      body.sy = 1;
      body.pressScale = 1;
      body.glow = 0;
      body.mergeX = 0;
      body.mergeY = 0;
      body.mergeStrength = 0;
      body.interactWeight = 0;
      body.rippleStrength = 0;
      body.dragging = false;
      body.pressed = false;
      body.hovered = false;
      body.config.element.classList.remove("lg-dragging-active");
      this.applyBodyStyles(body, performance.now());
    });
    this.notifyGlCanvas();
  }

  /**
   * Returns visible page-tier bodies for the StarKnightt WebGL2 Rounded-Rect Glass Layer.
   * Prioritizes actively interacting bodies + elements intersecting viewport.
   */
  private hasWebglBodies(): boolean {
    let found = false;
    this.bodies.forEach((b) => {
      if (!found && b.renderBackend === "webgl" && b.tier === "page" && b.config.element.isConnected) {
        found = true;
      }
    });
    return found;
  }

  /**
   * Returns visible page-tier WebGL2 bodies with LIVE getBoundingClientRect()
   * measurements relative to the fixed canvas origin — guarantees 0px transform/scroll offset.
   */
  public getVisiblePageBodies(
    maxCount = 28,
    originX = 0,
    originY = 0,
    viewW = 1440,
    viewH = 900,
    fromStep = false
  ): LiquidBodyRuntime[] {
    const vh = viewH || (typeof window !== "undefined" ? window.innerHeight : 900);
    const vw = viewW || (typeof window !== "undefined" ? window.innerWidth : 1440);
    const sx = typeof window !== "undefined" ? window.scrollX || 0 : 0;
    const sy = typeof window !== "undefined" ? window.scrollY || 0 : 0;
    const visible: LiquidBodyRuntime[] = [];

    this.bodies.forEach((b) => {
      const el = b.config.element;
      if (b.renderBackend === "css" || b.tier !== "page" || !el.isConnected) {
        delete el.dataset.lgGl;
        return;
      }

      if (!fromStep) {
        const rect = el.getBoundingClientRect();
        if (rect.width < 12 || rect.height < 12) {
          delete el.dataset.lgGl;
          return;
        }
        const liveCx = rect.left - originX + rect.width * 0.5;
        const liveCy = rect.top - originY + rect.height * 0.5;
        b.width = rect.width;
        b.height = rect.height;
        b.cx = liveCx - b.dx;
        b.cy = liveCy - b.dy;
        b.docCx = b.cx + (b.isFixed ? 0 : sx);
        b.docCy = b.cy + (b.isFixed ? 0 : sy);
        b.dirtyMeasure = false;
      } else if (originX !== 0 || originY !== 0) {
        b.cx -= originX;
        b.cy -= originY;
      }

      if (b.width < 12 || b.height < 12) {
        delete el.dataset.lgGl;
        return;
      }

      const top = b.cy + b.dy - b.height * 0.5;
      const bot = b.cy + b.dy + b.height * 0.5;
      const left = b.cx + b.dx - b.width * 0.5;
      const right = b.cx + b.dx + b.width * 0.5;
      if (bot >= -140 && top <= vh + 140 && right >= -80 && left <= vw + 80) {
        visible.push(b);
      } else {
        delete el.dataset.lgGl;
      }
    });

    // Prioritize interacting bodies & ensure parent containers precede nested child boxes cleanly
    if (visible.length > maxCount) {
      visible.sort((a, b) => {
        const aScore = (a.interactWeight > 0.01 ? 1000 : 0) - Math.abs(a.cy - vh * 0.5) * 0.1;
        const bScore = (b.interactWeight > 0.01 ? 1000 : 0) - Math.abs(b.cy - vh * 0.5) * 0.1;
        return bScore - aScore;
      });
      const overflow = visible.slice(maxCount);
      overflow.forEach((b) => {
        delete b.config.element.dataset.lgGl;
      });
      const kept = visible.slice(0, maxCount);
      kept.sort((a, b) => a.nestDepth - b.nestDepth);
      return kept;
    }

    visible.sort((a, b) => a.nestDepth - b.nestDepth);
    return visible;
  }

  public getImpulses(): LiquidImpulse[] {
    return this.impulses;
  }

  public getPointerSnapshot() {
    return this.pointer;
  }

  private step = (now: number) => {
    const rawDt = (now - this.lastTick) / 1000;
    this.lastTick = now;
    const dt = Math.min(0.032, Math.max(0.004, rawDt || 0.016));

    this.impulses = this.impulses.filter((imp) => now - imp.bornAt < 1400);

    // FastDOM Read Phase: batch live rects for WebGL2 bodies before physics/DOM writes
    const activeBodies: LiquidBodyRuntime[] = [];
    const scrollX = window.scrollX || 0;
    const scrollY = window.scrollY || 0;
    this.bodies.forEach((b) => {
      if (!b.config.element.isConnected) return;
      if (b.renderBackend === "webgl" && b.tier === "page") {
        const rect = b.config.element.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          b.width = rect.width;
          b.height = rect.height;
          b.cx = rect.left + rect.width * 0.5 - b.dx;
          b.cy = rect.top + rect.height * 0.5 - b.dy;
          b.docCx = b.cx + (b.isFixed ? 0 : scrollX);
          b.docCy = b.cy + (b.isFixed ? 0 : scrollY);
          b.dirtyMeasure = false;
          activeBodies.push(b);
        }
      } else if (b.width > 0 && b.height > 0) {
        if (!b.isFixed) {
          b.cx = b.docCx - scrollX;
          b.cy = b.docCy - scrollY;
        }
        activeBodies.push(b);
      }
    });

    for (const b of activeBodies) {
      b.mergeX = 0;
      b.mergeY = 0;
      b.mergeStrength = 0;
    }

    const vh = window.innerHeight;
    const n = activeBodies.length;

    // 1. Pairwise Same-Group Sibling Attach / Collision / Clean Detach
    // Strictly requires matching non-zero groupHash and matching nestDepth (no parent/child or idle-grid gluing!)
    for (let i = 0; i < n; i++) {
      const a = activeBodies[i];
      if (a.groupHash === 0 || a.config.collision === false) continue;
      const ay = a.cy + a.dy;
      if (ay + a.height * 0.5 < -140 || ay - a.height * 0.5 > vh + 140) continue;
      const ax = a.cx + a.dx;

      for (let j = i + 1; j < n; j++) {
        const b = activeBodies[j];
        if (a.tier !== b.tier || a.groupHash !== b.groupHash || a.nestDepth !== b.nestDepth || b.config.collision === false) {
          continue;
        }

        const bx = b.cx + b.dx;
        const by = b.cy + b.dy;
        if (by + b.height * 0.5 < -140 || by - b.height * 0.5 > vh + 140) continue;

        // Relative displacement from rest ensures at-rest/hovered siblings NEVER attract or glue together
        const relMoved = Math.hypot(a.dx - b.dx, a.dy - b.dy) > 3.5 || a.dragging || b.dragging;
        if (!relMoved) continue;

        const overlapX = (a.width + b.width) * 0.5 - Math.abs(bx - ax);
        const overlapY = (a.height + b.height) * 0.5 - Math.abs(by - ay);
        const gapX = -overlapX;
        const gapY = -overlapY;
        const edgeDist = Math.hypot(Math.max(0, gapX), Math.max(0, gapY));
        const mergeRange = a.dragging || b.dragging ? 26 : 16;

        const dxCenters = bx - ax;
        const dyCenters = by - ay;
        const centerLen = Math.max(1, Math.hypot(dxCenters, dyCenters));
        const dirX = dxCenters / centerLen;
        const dirY = dyCenters / centerLen;

        // Positive sepVel means centers are actively separating apart -> crisp pinch-off & zero suction!
        const sepVel = (b.vx - a.vx) * dirX + (b.vy - a.vy) * dirY;
        const activePullAway =
          (a.dragging && a.vx * dirX + a.vy * dirY < -28) ||
          (b.dragging && b.vx * dirX + b.vy * dirY > 28) ||
          sepVel > 40;

        if (overlapX > 0 && overlapY > 0) {
          // Physical overlap / contact: elastic momentum transfer + liquid bridge
          const nx = overlapX < overlapY ? (bx >= ax ? 1 : -1) : 0;
          const ny = overlapX >= overlapY ? (by >= ay ? 1 : -1) : 0;
          const pen = Math.min(overlapX, overlapY, 38);
          const imp = Math.min(pen * 18, 420) * dt;

          if (a.dragging && !b.dragging) {
            b.vx += nx * imp * 1.45;
            b.vy += ny * imp * 1.45;
          } else if (b.dragging && !a.dragging) {
            a.vx -= nx * imp * 1.45;
            a.vy -= ny * imp * 1.45;
          } else if (sepVel < 25) {
            // Gently separate non-dragged overlapping neighbors so they never get glued on release
            a.vx -= nx * imp * 0.85;
            a.vy -= ny * imp * 0.85;
            b.vx += nx * imp * 0.85;
            b.vy += ny * imp * 0.85;
          }

          const bw = activePullAway ? 0.35 : 1.0;
          a.mergeX += nx * bw;
          a.mergeY += ny * bw;
          a.mergeStrength = Math.max(a.mergeStrength, bw);
          b.mergeX -= nx * bw;
          b.mergeY -= ny * bw;
          b.mergeStrength = Math.max(b.mergeStrength, bw);
          a.lastCollisionAt = now;
          b.lastCollisionAt = now;
        } else if (edgeDist < mergeRange) {
          const prox = Math.max(0, 1 - edgeDist / mergeRange);
          const dragApproaching =
            (a.dragging && a.vx * dirX + a.vy * dirY > 12) ||
            (b.dragging && b.vx * dirX + b.vy * dirY < -12);

          // Tiny surface tension pull ONLY while actively dragging toward neighbor (0 when released/separating!)
          if (dragApproaching && !activePullAway) {
            const attract = prox * 32 * dt;
            if (!a.dragging && b.dragging) {
              a.vx += dirX * attract;
              a.vy += dirY * attract;
            }
            if (!b.dragging && a.dragging) {
              b.vx -= dirX * attract;
              b.vy -= dirY * attract;
            }
          }

          const detachFade = activePullAway ? 0.25 : a.dragging || b.dragging ? 1.0 : 0.65;
          const bw = prox * detachFade;
          if (bw > 0.06) {
            a.mergeX += dirX * bw;
            a.mergeY += dirY * bw;
            a.mergeStrength = Math.max(a.mergeStrength, bw);
            b.mergeX -= dirX * bw;
            b.mergeY -= dirY * bw;
            b.mergeStrength = Math.max(b.mergeStrength, bw);
          }
        }
      }
    }

    // 2. Single-Body Spring Integration, Local Reflection & Shader Kinematics
    let totalEnergy = 0;

    for (const body of activeBodies) {
      const cfg = body.config;
      const inView = body.cy + body.height * 0.5 > -120 && body.cy - body.height * 0.5 < vh + 120;
      if (!inView && Math.abs(body.dx) < 0.05 && Math.abs(body.dy) < 0.05) {
        continue;
      }

      const k = cfg.stiffness ?? DEFAULT_STIFFNESS;
      const c = cfg.damping ?? DEFAULT_DAMPING;
      const mass = cfg.mass ?? 1;
      const maxShift = cfg.maxShift ?? DEFAULT_MAX_SHIFT;

      // Local reflection highlight ONLY responds inside hovered/dragged box (zero static float!)
      const targetGlow = body.hovered || body.dragging || body.pressed ? 1 : 0;
      body.glow += (targetGlow - body.glow) * Math.min(1, 12 * dt);

      if ((body.hovered || body.dragging) && this.pointer.active) {
        const curX = body.cx + body.dx;
        const curY = body.cy + body.dy;
        const lx = ((this.pointer.x - curX) / Math.max(1, body.width * 0.5));
        const ly = ((this.pointer.y - curY) / Math.max(1, body.height * 0.5));
        body.localX += (Math.max(-1, Math.min(1, lx)) - body.localX) * Math.min(1, 14 * dt);
        body.localY += (Math.max(-1, Math.min(1, ly)) - body.localY) * Math.min(1, 14 * dt);

        const targetAngle = (Math.atan2(this.pointer.y - curY, this.pointer.x - curX) * 180) / Math.PI + 90;
        const angleDiff = ((targetAngle - body.lightAngle + 540) % 360) - 180;
        body.lightAngle += angleDiff * Math.min(1, 12 * dt);
      } else {
        body.localX += (0 - body.localX) * Math.min(1, 8 * dt);
        body.localY += (-0.4 - body.localY) * Math.min(1, 8 * dt);
      }

      // Hookean critically-damped spring return when not actively dragged
      if (body.dragging) {
        // Decay velocity cleanly when pointer pauses mid-drag so elongation relaxes smoothly
        body.vx *= Math.exp(-14 * dt);
        body.vy *= Math.exp(-14 * dt);
        if (Math.abs(body.vx) < 1) body.vx = 0;
        if (Math.abs(body.vy) < 1) body.vy = 0;
      } else if (cfg.elastic !== false) {
        const fx = -k * body.dx - c * body.vx;
        const fy = -k * body.dy - c * body.vy;
        body.vx += (fx / mass) * dt;
        body.vy += (fy / mass) * dt;
        body.dx += body.vx * dt;
        body.dy += body.vy * dt;

        if (Math.abs(body.dx) > maxShift * 1.4) {
          body.dx = Math.sign(body.dx) * maxShift * 1.4;
          body.vx *= 0.5;
        }
        if (Math.abs(body.dy) > maxShift * 1.4) {
          body.dy = Math.sign(body.dy) * maxShift * 1.4;
          body.vy *= 0.5;
        }
      }

      // Snap tiny sub-pixel spring residue completely to rest so idle elements sit stone-still
      if (
        !body.dragging &&
        !body.pressed &&
        body.mergeStrength < 0.02 &&
        Math.hypot(body.dx, body.dy) < 0.12 &&
        Math.hypot(body.vx, body.vy) < 1.5
      ) {
        body.dx = 0;
        body.dy = 0;
        body.vx = 0;
        body.vy = 0;
        body.mergeStrength = 0;
      }

      // StarKnightt click press compression pulse (in shader only!)
      const pressAge = body.lastPressAt ? (now - body.lastPressAt) / 1000 : 10;
      if (body.pressed) {
        body.pressScale += (0.955 - body.pressScale) * Math.min(1, 22 * dt);
      } else if (pressAge < 1.0) {
        body.pressScale = 1 - 0.048 * Math.exp(-9.5 * pressAge) * Math.cos(16 * pressAge);
      } else {
        body.pressScale += (1 - body.pressScale) * Math.min(1, 16 * dt);
      }

      // Contact perpendicular conservation factors for WebGL2 SDF shader
      let targetSx = 1;
      let targetSy = 1;
      if (body.mergeStrength > 0.02) {
        const mxAbs = Math.abs(body.mergeX);
        const myAbs = Math.abs(body.mergeY);
        const bulge = Math.min(0.055, body.mergeStrength * 0.042);
        if (mxAbs >= myAbs) {
          targetSx += bulge * 0.6;
          targetSy += bulge * 0.4;
        } else {
          targetSy += bulge * 0.6;
          targetSx += bulge * 0.4;
        }
      }
      body.sx += (targetSx - body.sx) * Math.min(1, 18 * dt);
      body.sy += (targetSy - body.sy) * Math.min(1, 18 * dt);

      // Keep interactWeight strictly for drag/bridge/press kinematics (hover glow travels separately!)
      const targetInteract = Math.max(
        body.dragging ? 1 : 0,
        body.pressed ? 0.65 : 0,
        body.mergeStrength,
        Math.min(1, Math.hypot(body.dx, body.dy) / 18)
      );
      body.interactWeight += (targetInteract - body.interactWeight) * Math.min(1, 16 * dt);
      if (body.interactWeight < 0.004 && targetInteract === 0) {
        body.interactWeight = 0;
      }

      if (body.rippleStrength > 0.005) {
        body.rippleStrength *= Math.exp(-3.6 * dt);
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
        body.glow * 8 +
        body.mergeStrength * 12 +
        body.interactWeight * 8 +
        body.rippleStrength * 20 +
        (pressAge < 0.9 ? 10 : 0);
    }

    this.globalListeners.forEach((cb) => {
      cb(this.impulses, this.pointer);
    });
    this.notifyGlCanvas(true);

    if (now < this.wakeUntil || this.impulses.length > 0 || this.dragState !== null || totalEnergy > 0.35) {
      this.rafId = requestAnimationFrame(this.step);
    } else {
      this.rafId = null;
    }
  };

  private applyBodyStyles(body: LiquidBodyRuntime, now: number) {
    const el = body.config.element;
    if (!el.isConnected) return;

    const rippleAge = body.lastRippleAt ? Math.min(1, (now - body.lastRippleAt) / 620) : 1;
    const dxStr = body.dx === 0 ? "0px" : `${body.dx.toFixed(2)}px`;
    const dyStr = body.dy === 0 ? "0px" : `${body.dy.toFixed(2)}px`;
    const angleStr = `${body.lightAngle.toFixed(1)}deg`;
    const glowStr = body.glow.toFixed(3);
    const ripStr = body.rippleStrength.toFixed(3);
    const ripAgeStr = rippleAge.toFixed(3);

    const sig = `${dxStr}|${dyStr}|${angleStr}|${glowStr}|${ripStr}|${ripAgeStr}`;
    if (sig === body.lastCssSignature) return;
    body.lastCssSignature = sig;

    if (body.config.renderBackend !== "css") {
      el.style.setProperty("--lg-dx", dxStr);
      el.style.setProperty("--lg-dy", dyStr);
    }
    el.style.setProperty("--lg-angle", angleStr);
    el.style.setProperty("--lg-glow", glowStr);
    if (body.rippleStrength > 0 || rippleAge < 1) {
      el.style.setProperty("--lg-ripple-x", `${body.lastRippleX.toFixed(1)}%`);
      el.style.setProperty("--lg-ripple-y", `${body.lastRippleY.toFixed(1)}%`);
      el.style.setProperty("--lg-ripple-s", ripStr);
      el.style.setProperty("--lg-ripple-p", ripAgeStr);
    }
  }
}

export const liquidEngine = new LiquidPhysicsEngine();
