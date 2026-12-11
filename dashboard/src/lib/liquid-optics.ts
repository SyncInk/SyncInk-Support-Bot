/**
 * Apple iOS 26 / visionOS Optical Liquid Glass Engine
 *
 * - Runtime Snell's-law convex squircle displacement map generator (canvas -> PNG data URI)
 * - Directional specular rim generator driven by pointer light angle (--lx, --ly)
 * - LRU geometry cache & debounced ResizeObserver support
 * - Real 3-tier feature detection (not UA sniffing alone)
 * - Viewport-aware global refraction slot cap (<= 6 active SVG filters)
 */

export type LiquidTier = 1 | 2 | 3;

export interface SquircleMapOptions {
  width: number;
  height: number;
  radius: number;
  bezelWidth?: number;
  glassThickness?: number;
  ior?: number;
}

export interface OpticalMaps {
  key: string;
  displacementUrl: string;
  rimUrl: string;
  maxScale: number;
  width: number;
  height: number;
}

export interface LiquidFilterDescriptor {
  id: string;
  displacementUrl: string;
  width: number;
  height: number;
  baseScale: number;
  pressed: boolean;
  priority: number;
  inView: boolean;
}

const MAX_CACHE_ENTRIES = 64;
export const MAX_REFRACTIVE_FILTERS = 6;

const opticalCache = new Map<string, OpticalMaps>();

function quantizeDim(v: number): number {
  return Math.max(24, Math.round(v / 4) * 4);
}

/**
 * Signed distance and outward unit normal for a rounded rectangle
 * centered at (0, 0). Negative sd = interior, 0 = perimeter.
 */
function roundedRectField(
  px: number,
  py: number,
  hw: number,
  hh: number,
  r: number
): { sd: number; nx: number; ny: number } {
  const qx = Math.abs(px) - (hw - r);
  const qy = Math.abs(py) - (hh - r);
  const mx = Math.max(qx, 0);
  const my = Math.max(qy, 0);
  const outDist = Math.hypot(mx, my);
  const inDist = Math.min(Math.max(qx, qy), 0);
  const sd = outDist + inDist - r;

  let gx = 0;
  let gy = 0;
  if (qx > 0 && qy > 0) {
    const len = Math.max(1e-4, Math.hypot(qx, qy));
    gx = Math.sign(px) * (qx / len);
    gy = Math.sign(py) * (qy / len);
  } else if (qx >= qy) {
    gx = Math.sign(px) || 1;
    gy = 0;
  } else {
    gx = 0;
    gy = Math.sign(py) || 1;
  }

  return { sd, nx: gx, ny: gy };
}

/**
 * Generates convex squircle bezel displacement + specular rim PNG data URIs.
 * - Center stays flat (RGB 128, 128) so labels remain razor-sharp.
 * - Curved outer bezel (16-24px) bends light rays inward across the Snell profile
 *   so grid lines, stripes, and scrolling headings visibly curve inside the rim
 *   while sampling strictly from valid interior backdrop pixels (zero blank edge clipping).
 */
export function getSquircleOpticalMaps(opts: SquircleMapOptions): OpticalMaps {
  const width = quantizeDim(opts.width);
  const height = quantizeDim(opts.height);
  const maxR = Math.min(width, height) * 0.5;
  const radius = Math.min(maxR, Math.max(6, Math.round((opts.radius || 18) / 2) * 2));
  const bezelWidth = Math.min(
    Math.min(width, height) * 0.48,
    Math.max(10, Math.min(26, opts.bezelWidth ?? 20))
  );
  const glassThickness = opts.glassThickness ?? 52;
  const ior = opts.ior ?? 1.5;

  const key = `${width}x${height}:r${radius}:b${Math.round(bezelWidth)}:t${Math.round(glassThickness)}`;
  const cached = opticalCache.get(key);
  if (cached) {
    opticalCache.delete(key);
    opticalCache.set(key, cached);
    return cached;
  }

  if (typeof document === "undefined") {
    return { key, displacementUrl: "", rimUrl: "", maxScale: glassThickness, width, height };
  }

  // Crisp resolution map (up to 480px) for clean squircle edges
  const scaleRatio = Math.min(1, 480 / Math.max(width, height));
  const cw = Math.max(48, Math.round(width * scaleRatio));
  const ch = Math.max(24, Math.round(height * scaleRatio));
  const sx = cw / width;
  const sy = ch / height;

  const dispCanvas = document.createElement("canvas");
  dispCanvas.width = cw;
  dispCanvas.height = ch;
  const dCtx = dispCanvas.getContext("2d");

  const rimCanvas = document.createElement("canvas");
  rimCanvas.width = cw;
  rimCanvas.height = ch;
  const rCtx = rimCanvas.getContext("2d");

  if (!dCtx || !rCtx) {
    return { key, displacementUrl: "", rimUrl: "", maxScale: glassThickness, width, height };
  }

  const dImg = dCtx.createImageData(cw, ch);
  const rImg = rCtx.createImageData(cw, ch);
  const dData = dImg.data;
  const rData = rImg.data;

  const hw = width * 0.5;
  const hh = height * 0.5;
  const invN = 1 / ior;

  for (let py = 0; py < ch; py++) {
    const wy = (py + 0.5) / sy - hh;
    for (let px = 0; px < cw; px++) {
      const wx = (px + 0.5) / sx - hw;
      const { sd, nx, ny } = roundedRectField(wx, wy, hw, hh, radius);
      const idx = (py * cw + px) * 4;

      if (sd > 0) {
        dData[idx] = 128;
        dData[idx + 1] = 128;
        dData[idx + 2] = 128;
        dData[idx + 3] = 255;
        rData[idx] = 255;
        rData[idx + 1] = 255;
        rData[idx + 2] = 255;
        rData[idx + 3] = 0;
        continue;
      }

      const depthInward = -sd;
      if (depthInward >= bezelWidth) {
        dData[idx] = 128;
        dData[idx + 1] = 128;
        dData[idx + 2] = 128;
        dData[idx + 3] = 255;
        rData[idx] = 220;
        rData[idx + 1] = 202;
        rData[idx + 2] = 249;
        rData[idx + 3] = 0;
        continue;
      }

      // Normalized distance from outer rim [0 -> 1]
      const u = depthInward / bezelWidth;
      // Convex dome profile: steep refractive curvature at perimeter curving smoothly into flat center
      const surfaceSlope = Math.pow(1 - u, 1.32) * 1.48;
      const thetaI = Math.atan(surfaceSlope);
      const thetaT = Math.asin(Math.min(0.99, Math.sin(thetaI) * invN));
      const deviation = Math.sin(thetaI - thetaT);

      // Pull along inward normal (-nx, -ny) so bent pixels are sampled from valid interior backdrop
      const mag = Math.min(1, deviation * 2.55);
      const rVal = Math.round(128 - nx * mag * 126);
      const gVal = Math.round(128 - ny * mag * 126);

      dData[idx] = Math.min(255, Math.max(0, rVal));
      dData[idx + 1] = Math.min(255, Math.max(0, gVal));
      dData[idx + 2] = 180;
      dData[idx + 3] = 255;

      // Specular Fresnel highlight concentrated along outer 3px rim
      const rimBand = Math.exp(-depthInward * 0.48);
      const topLeftDot = Math.max(0, (-nx - ny) * 0.707);
      const specAlpha = Math.round(Math.min(255, (rimBand * 0.42 + rimBand * topLeftDot * 0.58) * 240));
      rData[idx] = 244;
      rData[idx + 1] = 236;
      rData[idx + 2] = 255;
      rData[idx + 3] = specAlpha;
    }
  }

  dCtx.putImageData(dImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const result: OpticalMaps = {
    key,
    displacementUrl: dispCanvas.toDataURL("image/png"),
    rimUrl: rimCanvas.toDataURL("image/png"),
    maxScale: Math.max(36, Math.round(glassThickness)),
    width,
    height,
  };

  opticalCache.set(key, result);
  if (opticalCache.size > MAX_CACHE_ENTRIES) {
    const oldestKey = opticalCache.keys().next().value;
    if (oldestKey) opticalCache.delete(oldestKey);
  }
  return result;
}

/**
 * Generates a circular 120px spherical convex lens displacement map for the desktop hero lens.
 */
export function getCircularLensMap(diameter = 120): string {
  const cacheKey = `lens:${diameter}:v2`;
  const cached = opticalCache.get(cacheKey);
  if (cached) return cached.displacementUrl;
  if (typeof document === "undefined") return "";

  const canvas = document.createElement("canvas");
  canvas.width = diameter;
  canvas.height = diameter;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  const img = ctx.createImageData(diameter, diameter);
  const data = img.data;
  const radius = diameter * 0.5;

  for (let y = 0; y < diameter; y++) {
    for (let x = 0; x < diameter; x++) {
      const dx = (x + 0.5 - radius) / radius;
      const dy = (y + 0.5 - radius) / radius;
      const r = Math.hypot(dx, dy);
      const idx = (y * diameter + x) * 4;

      if (r >= 1) {
        data[idx] = 128;
        data[idx + 1] = 128;
        data[idx + 2] = 128;
        data[idx + 3] = 255;
        continue;
      }

      // Strong convex spherical lens magnification + curved perimeter wrap
      const magPull = Math.pow(r, 1.45) * 0.96;
      const nx = r > 1e-4 ? dx / r : 0;
      const ny = r > 1e-4 ? dy / r : 0;
      data[idx] = Math.round(128 - nx * magPull * 124);
      data[idx + 1] = Math.round(128 - ny * magPull * 124);
      data[idx + 2] = 200;
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  const url = canvas.toDataURL("image/png");
  opticalCache.set(cacheKey, {
    key: cacheKey,
    displacementUrl: url,
    rimUrl: "",
    maxScale: 54,
    width: diameter,
    height: diameter,
  });
  return url;
}

/**
 * Feature-based 3-tier optical detection:
 * - Tier 3: reduced-motion, reduced-transparency, high-contrast, saveData, or low-RAM (<=4GB)
 * - Tier 1 (Chromium): live DOM test render confirms SVG `backdrop-filter: url(#...)` compositor support
 * - Tier 2 (Safari / Firefox): blur + saturate + specular rim + edge gradients
 */
export function detectLiquidTier(): LiquidTier {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return 2;
  }

  try {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) return 3;
    if (window.matchMedia?.("(prefers-reduced-transparency: reduce)")?.matches) return 3;
    if (window.matchMedia?.("(prefers-contrast: more)")?.matches) return 3;

    const navAny = navigator as Navigator & {
      connection?: { saveData?: boolean };
      deviceMemory?: number;
    };
    if (navAny.connection?.saveData) return 3;
    if (typeof navAny.deviceMemory === "number" && navAny.deviceMemory <= 4) return 3;

    const testEl = document.createElement("div");
    testEl.style.position = "fixed";
    testEl.style.left = "-9999px";
    testEl.style.width = "4px";
    testEl.style.height = "4px";
    testEl.style.backdropFilter = "url(#lg-feature-probe) blur(1px) saturate(1.4)";
    document.body.appendChild(testEl);

    const computed = window.getComputedStyle(testEl).backdropFilter || "";
    document.body.removeChild(testEl);

    const hasUrlBackdrop =
      typeof window.CSS?.supports === "function" &&
      window.CSS.supports("backdrop-filter", "url(#lg-probe)") &&
      computed.includes("url(") &&
      typeof SVGFEDisplacementMapElement !== "undefined";

    if (!hasUrlBackdrop) return 2;

    const rootStyle = document.documentElement.style as CSSStyleDeclaration & {
      MozAppearance?: string;
    };
    const isGecko = typeof rootStyle.MozAppearance !== "undefined" || "InstallTrigger" in window;
    const isBlinkPaintCapable =
      "paintWorklet" in (window.CSS || {}) ||
      Boolean((window as Window & { chrome?: unknown }).chrome);

    return !isGecko && isBlinkPaintCapable ? 1 : 2;
  } catch {
    return 2;
  }
}

/**
 * Viewport-gated global slot allocator ensuring at most MAX_REFRACTIVE_FILTERS (6)
 * SVG displacement filters exist in DOM simultaneously.
 */
class LiquidFilterRegistry {
  private descriptors = new Map<string, LiquidFilterDescriptor>();
  private activeIds = new Set<string>();
  private listeners = new Set<() => void>();
  private flushTimer = 0;

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  upsert(desc: LiquidFilterDescriptor) {
    this.descriptors.set(desc.id, desc);
    this.scheduleReconcile();
  }

  remove(id: string) {
    if (this.descriptors.delete(id)) {
      this.activeIds.delete(id);
      this.scheduleReconcile();
    }
  }

  isAllocated(id: string): boolean {
    return this.activeIds.has(id);
  }

  getActiveFilters(): LiquidFilterDescriptor[] {
    const list: LiquidFilterDescriptor[] = [];
    this.activeIds.forEach((id) => {
      const d = this.descriptors.get(id);
      if (d) list.push(d);
    });
    return list;
  }

  private scheduleReconcile() {
    if (typeof window === "undefined") return;
    if (this.flushTimer) return;
    this.flushTimer = window.requestAnimationFrame(() => {
      this.flushTimer = 0;
      this.reconcile();
    });
  }

  private reconcile() {
    const visible = Array.from(this.descriptors.values()).filter(
      (d) => d.inView && Boolean(d.displacementUrl)
    );
    visible.sort((a, b) => {
      if (b.priority !== a.priority) return b.priority - a.priority;
      if (a.pressed !== b.pressed) return a.pressed ? -1 : 1;
      return b.width * b.height - a.width * a.height;
    });

    const nextActive = new Set<string>(
      visible.slice(0, MAX_REFRACTIVE_FILTERS).map((d) => d.id)
    );

    let changed = nextActive.size !== this.activeIds.size;
    if (!changed) {
      nextActive.forEach((id) => {
        if (!this.activeIds.has(id)) {
          changed = true;
        }
      });
    }

    if (changed || nextActive.size > 0) {
      this.activeIds = nextActive;
      this.listeners.forEach((fn) => fn());
    }
  }
}

export const liquidFilterRegistry = new LiquidFilterRegistry();
