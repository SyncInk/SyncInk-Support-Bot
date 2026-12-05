"use client";

import { useEffect, useRef } from "react";

/**
 * LiquidGlassField — Multi-surface Living Liquid Glass engine extending the raw WebGL2
 * architecture of StarKnightt/liquid-glass (https://github.com/StarKnightt/liquid-glass, MIT).
 *
 * Original upstream features preserved:
 * - Raw WebGL2 (#version 300 es) fullscreen triangle via gl_VertexID (zero VBOs)
 * - Offscreen 2D canvas texture refraction with mipmaps
 * - Chromatic RGB dispersion, Blinn-Phong specular highlight, Fresnel rim light & shadow
 * - Velocity-aligned squash-and-stretch & low-order angular harmonic rim wobble
 * - Traveling Gaussian wave-packet click/touch ripples
 *
 * Separate extensions implemented here:
 * - Multiple independently controlled interactive glass surfaces (up to 8 nodes)
 * - Polynomial cubic smooth-minimum (sminCubic) metaball merging & meniscus necks
 * - Capillary surface-tension attraction in near-contact envelope
 * - Pairwise collision-responsive deformation & momentum transfer
 * - Near-critically damped natural elastic recovery to anchor positions
 * - Dynamic pointer-tracked lighting, idle RAF auto-sleep & multi-touch capture
 */

export interface LiquidFieldNodeConfig {
  id: string;
  /** Normalized horizontal center within container (0..1) */
  x: number;
  /** Normalized vertical center within container (0..1) */
  y: number;
  /** Surface radius in CSS px */
  radius?: number;
  /** Subtle optical border/body tint hex */
  tint?: string;
  /** Optional center caption */
  label?: string;
}

export interface LiquidGlassFieldProps {
  /** Heading lines drawn onto the optical backdrop texture */
  text?: string[];
  subText?: string;
  tagline?: string;
  backgroundColor?: string;
  textColor?: string;
  accentColors?: string[];
  /** Multiple independent liquid glass surfaces (up to 8) */
  nodes?: LiquidFieldNodeConfig[];
  magnification?: number;
  refraction?: number;
  frost?: number;
  /** Cubic SDF smooth-union merge range in CSS px (default 26) */
  mergeRadius?: number;
  /** Restoring spring stiffness (default 155) */
  stiffness?: number;
  /** Restoring damping coefficient (default 22 — near-critical viscous recovery) */
  damping?: number;
  className?: string;
  onNodeClick?: (id: string) => void;
}

const DEFAULT_NODES: LiquidFieldNodeConfig[] = [
  { id: "lens-1", x: 0.34, y: 0.52, radius: 74, tint: "#60a5fa" },
  { id: "lens-2", x: 0.50, y: 0.50, radius: 82, tint: "#818cf8" },
  { id: "lens-3", x: 0.66, y: 0.52, radius: 74, tint: "#38bdf8" },
];

const DEFAULT_ACCENTS = ["#3b82f6", "#6366f1", "#22d3ee", "#10b981"];

const FIELD_VERT = `#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const FIELD_FRAG = `#version 300 es
precision highp float;
precision highp int;

uniform sampler2D uTex;
uniform vec2  uRes;
uniform float uTime;
uniform float uDpr;
uniform float uMag;
uniform float uRefract;
uniform float uFrost;
uniform float uBgLum;
uniform float uMergeK;
uniform int   uAccentCount;
uniform vec3  uAccents[4];
uniform int   uNodeCount;
uniform vec4  uNodes[8];      // xy: center (device px, bottom-left), z: radius, w: pressScale
uniform vec4  uMotions[8];    // xy: velocity dir, z: stretch, w: wobble amp
uniform vec3  uTints[8];
uniform vec4  uProbe;         // xy: pointer/touch (device px), z: active (0..1), w: pressing (0..1)
uniform int   uRippleCount;
uniform vec4  uRipples[8];    // xy: origin, z: age s, w: amplitude

out vec4 outColor;

float hash21(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float sminCubic(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / max(k, 0.0001);
  return min(a, b) - h * h * h * k * (1.0 / 6.0);
}

// Traveling wave-packet ripples derived from StarKnightt/liquid-glass
vec2 rippleOffset(vec2 frag) {
  vec2 off = vec2(0.0);
  for (int i = 0; i < 8; i++) {
    if (i >= uRippleCount) break;
    vec4 rp = uRipples[i];
    vec2 d = frag - rp.xy;
    float dist = max(length(d), 1.0);
    float front = rp.z * 520.0 * uDpr;
    float x = (dist - front) / (90.0 * uDpr);
    float wave = sin(x * 6.2831853) * exp(-x * x * 3.0);
    float atten = exp(-rp.z * 2.2) * exp(-dist / (900.0 * uDpr));
    off += (d / dist) * wave * atten * rp.w * 14.0 * uDpr;
  }
  return off;
}

vec3 applyAccents(vec3 c, vec2 uv) {
  for (int i = 0; i < 4; i++) {
    if (i >= uAccentCount) break;
    float fi = float(i);
    float t = uTime * 0.09 + fi * 1.7;
    vec2 center = vec2(
      0.5 + 0.36 * sin(t * 0.9 + fi * 2.4),
      0.5 + 0.30 * cos(t * 0.7 + fi * 1.3)
    );
    vec2 d = (uv - center) * vec2(uRes.x / max(uRes.y, 1.0), 1.0);
    float a = smoothstep(0.58, 0.0, length(d));
    if (uBgLum > 0.5) {
      c *= mix(vec3(1.0), uAccents[i], a * 0.48);
    } else {
      c += uAccents[i] * a * 0.065;
    }
  }
  return c;
}

vec3 bgAt(vec2 frag, vec2 roff) {
  vec2 uv = clamp((frag + roff) / max(uRes, vec2(1.0)), 0.0, 1.0);
  return applyAccents(texture(uTex, uv).rgb, uv);
}

// Single-node deformed SDF with velocity squash-stretch + harmonic rim wobble
float nodeSdf(vec2 frag, vec4 node, vec4 mot) {
  vec2 q = frag - node.xy;
  vec2 dir = mot.xy;
  float stretch = mot.z;
  if (stretch > 0.001) {
    vec2 tangent = vec2(dir.y, -dir.x);
    float a = dot(q, dir) / (1.0 + stretch);
    float b = dot(q, tangent) * (1.0 + stretch * 0.48);
    q = dir * a + tangent * b;
  }
  float ang = atan(q.y, q.x);
  float wob = mot.w * (
      0.030 * sin(ang * 3.0 + uTime * 2.1)
    + 0.022 * sin(ang * 5.0 - uTime * 3.3)
    + 0.014 * sin(ang * 7.0 + uTime * 4.7)
  ) + 0.004 * sin(ang * 2.0 + uTime * 0.8);
  float Rw = node.z * node.w * (1.0 + wob);
  return length(q) - Rw;
}

// Combined multi-surface SDF + weighted center/tint/radius for dome normals
void evalField(
  vec2 frag,
  out float field,
  out vec2 effCenter,
  out float effRadius,
  out vec3 blendTint,
  out float neckTension
) {
  field = 1e6;
  float minD = 1e6;
  effCenter = frag;
  effRadius = 60.0 * uDpr;
  blendTint = vec3(0.5);

  float wSum = 0.0;
  vec2 weightedC = vec2(0.0);
  float weightedR = 0.0;
  vec3 weightedT = vec3(0.0);
  float band = 20.0 * uDpr;

  for (int i = 0; i < 8; i++) {
    if (i >= uNodeCount) break;
    float di = nodeSdf(frag, uNodes[i], uMotions[i]);
    minD = min(minD, di);
    field = (i == 0) ? di : sminCubic(field, di, uMergeK);
    float w = exp(-max(0.0, di) / band) + 0.0005;
    weightedC += uNodes[i].xy * w;
    weightedR += (uNodes[i].z * uNodes[i].w) * w;
    weightedT += uTints[i] * w;
    wSum += w;
  }

  // Subtle cursor meniscus pull when pointer hovers close to any glass edge
  if (uProbe.z > 0.02) {
    float probeR = (10.0 + uProbe.w * 8.0) * uDpr;
    float dp = length(frag - uProbe.xy) - probeR;
    float bridged = sminCubic(field, dp + 10.0 * uDpr, 16.0 * uDpr);
    field = mix(field, min(field, bridged), uProbe.z * 0.42);
  }

  if (wSum > 0.0) {
    effCenter = weightedC / wSum;
    effRadius = weightedR / wSum;
    blendTint = weightedT / wSum;
  }
  neckTension = clamp((minD - field) / (12.0 * uDpr), 0.0, 1.0);
}

void main() {
  vec2 frag = gl_FragCoord.xy;
  vec2 roff = rippleOffset(frag);

  float field;
  vec2 effCenter;
  float effRadius;
  vec3 blendTint;
  float neckTension;
  evalField(frag, field, effCenter, effRadius, blendTint, neckTension);

  float aa = 1.5 * uDpr;
  float inside = smoothstep(aa, -aa, field);

  // Subtle optical drop shadow
  float shadowDist = field;
  vec3 col = bgAt(frag, roff);
  if (shadowDist > -aa && shadowDist < effRadius * 0.65) {
    float sh = smoothstep(effRadius * 0.65, 0.0, shadowDist) * 0.09 * (1.0 - inside);
    col *= 1.0 - sh;
  }

  if (inside > 0.0) {
    // Central-difference height gradient over the combined multi-surface SDF
    float eps = 1.65 * uDpr;
    float fR; vec2 cTmp; float rTmp; vec3 tTmp; float nTmp;
    evalField(frag + vec2(eps, 0.0), fR, cTmp, rTmp, tTmp, nTmp);
    float fL;
    evalField(frag - vec2(eps, 0.0), fL, cTmp, rTmp, tTmp, nTmp);
    float fU;
    evalField(frag + vec2(0.0, eps), fU, cTmp, rTmp, tTmp, nTmp);
    float fD;
    evalField(frag - vec2(0.0, eps), fD, cTmp, rTmp, tTmp, nTmp);

    float depth = max(0.0, -field);
    float r01 = clamp(1.0 - depth / max(effRadius, 1.0), 0.0, 1.0);
    float h = sqrt(max(1.0 - r01 * r01, 0.0));
    vec2 gradSDF = vec2(fR - fL, fU - fD) / max(2.0 * eps, 0.001);
    float slope = 1.0 - smoothstep(0.0, 0.55, depth / max(effRadius, 1.0));
    vec3 N = normalize(vec3(gradSDF * (0.45 + 0.65 * slope), max(h * 1.12, 0.32)));

    vec2 mfrag = effCenter + (frag - effCenter) / uMag;
    float bend = 1.0 - h;
    vec2 refr = -N.xy * bend * uRefract * effRadius * 0.85;
    float ca = 0.16 * uRefract;

    float frostR = uFrost * (0.25 + 0.75 * bend) * 9.0 * uDpr;
    vec2 taps[5] = vec2[5](
      vec2(0.0, 0.0), vec2(1.0, 0.3), vec2(-0.6, 0.9),
      vec2(-0.9, -0.5), vec2(0.5, -0.9)
    );

    vec3 acc = vec3(0.0);
    for (int i = 0; i < 5; i++) {
      vec2 o = taps[i] * frostR;
      acc.r += bgAt(mfrag + refr * (1.0 + ca) + o, roff).r;
      acc.g += bgAt(mfrag + refr + o, roff).g;
      acc.b += bgAt(mfrag + refr * (1.0 - ca) + o, roff).b;
    }
    vec3 glass = acc / 5.0;

    float lum = dot(glass, vec3(0.299, 0.587, 0.114));
    glass = mix(vec3(lum), glass, 1.16);
    glass = mix(glass, glass * (0.85 + blendTint * 0.30), 0.22);

    // Dynamic lighting tracks active pointer/touch across merged droplets
    vec2 pNorm = uProbe.z > 0.01 ? (uProbe.xy / max(uRes, vec2(1.0))) - 0.5 : vec2(0.0);
    vec3 L = normalize(vec3(-0.32 + pNorm.x * 0.75, 0.56 + pNorm.y * 0.55, 0.76));
    vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
    float ndh = max(dot(N, H), 0.0);
    float spec = pow(ndh, 90.0) * 0.85 + pow(ndh, 18.0) * 0.16;
    float fres = 0.03 + 0.97 * pow(1.0 - max(N.z, 0.0), 3.2);

    glass += blendTint * neckTension * 0.12;
    glass += vec3(0.84, 0.91, 1.0) * fres * 0.22;
    glass += spec;
    glass += smoothstep(aa * 2.4, 0.0, abs(field)) * 0.22;
    glass += (hash21(frag + uTime) - 0.5) * uFrost * 0.04;

    col = mix(col, glass, inside);
  }

  outColor = vec4(col, 1.0);
}`;

function hexToRgb(hex: string): [number, number, number] {
  let h = hex.replace("#", "");
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  const n = parseInt(h, 16);
  if (Number.isNaN(n)) return [0.45, 0.58, 0.96];
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function compileFieldProgram(gl: WebGL2RenderingContext): WebGLProgram | null {
  const compile = (type: number, src: string) => {
    const s = gl.createShader(type);
    if (!s) return null;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      console.error("LiquidGlassField shader compile error:", gl.getShaderInfoLog(s));
      gl.deleteShader(s);
      return null;
    }
    return s;
  };
  const vs = compile(gl.VERTEX_SHADER, FIELD_VERT);
  const fs = compile(gl.FRAGMENT_SHADER, FIELD_FRAG);
  if (!vs || !fs) return null;
  const prog = gl.createProgram();
  if (!prog) return null;
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    console.error("LiquidGlassField program link error:", gl.getProgramInfoLog(prog));
    gl.deleteProgram(prog);
    return null;
  }
  return prog;
}

export function LiquidGlassField({
  text,
  subText,
  tagline,
  backgroundColor = "#04050b",
  textColor = "#f8fafc",
  accentColors = DEFAULT_ACCENTS,
  nodes = DEFAULT_NODES,
  magnification = 1.12,
  refraction = 0.55,
  frost = 0.04,
  mergeRadius = 26,
  stiffness = 155,
  damping = 22,
  className,
  onNodeClick,
}: LiquidGlassFieldProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const accentsKey = accentColors.join(",");
  const nodesKey = JSON.stringify(nodes);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const accents = accentColors.slice(0, 4).map(hexToRgb);
    const bgRgb = hexToRgb(backgroundColor);
    const bgLum = 0.299 * bgRgb[0] + 0.587 * bgRgb[1] + 0.114 * bgRgb[2];
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const activeNodes = nodes.slice(0, 8);

    // Offscreen optical backdrop texture
    const textCanvas = document.createElement("canvas");
    const fontStack = `-apple-system, "SF Pro Display", "Segoe UI", "Helvetica Neue", Arial, sans-serif`;

    const paintBackdrop = (w: number, h: number, dpr: number) => {
      textCanvas.width = Math.max(1, Math.round(w * dpr));
      textCanvas.height = Math.max(1, Math.round(h * dpr));
      const ctx = textCanvas.getContext("2d");
      if (!ctx) return;
      ctx.scale(dpr, dpr);

      ctx.fillStyle = backgroundColor;
      ctx.fillRect(0, 0, w, h);

      // Subtle architectural grid lines behind the crystal lenses to show refraction clearly
      ctx.strokeStyle = bgLum > 0.5 ? "rgba(0,0,0,0.045)" : "rgba(148,163,184,0.07)";
      ctx.lineWidth = 1;
      for (let gx = 0; gx < w; gx += 48) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, h);
        ctx.stroke();
      }
      for (let gy = 0; gy < h; gy += 48) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(w, gy);
        ctx.stroke();
      }

      if (subText) {
        ctx.fillStyle = textColor;
        ctx.globalAlpha = 0.45;
        const subSize = Math.max(11, w * 0.01);
        ctx.font = `600 ${subSize}px ${fontStack}`;
        ctx.textAlign = "center";
        ctx.fillText(subText.toUpperCase(), w / 2, h * 0.26);
      }

      const fontSize = Math.min(w * 0.09, h * 0.18);
      ctx.globalAlpha = 1;
      ctx.font = `700 ${fontSize}px ${fontStack}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const lines = text ?? [];
      const lineHeight = fontSize * 1.1;
      const startY = h / 2 - (lines.length * lineHeight) / 2 + lineHeight / 2;
      lines.forEach((line, i) => {
        ctx.fillStyle = textColor;
        ctx.fillText(line, w / 2, startY + i * lineHeight);
      });

      if (tagline) {
        ctx.globalAlpha = 0.45;
        const tagSize = Math.max(11, w * 0.011);
        ctx.font = `400 ${tagSize}px ${fontStack}`;
        ctx.fillText(tagline, w / 2, h * 0.78);
      }
      ctx.globalAlpha = 1;
    };

    const gl = canvas.getContext("webgl2", {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: "high-performance",
    });

    if (!gl) {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      paintBackdrop(rect.width, rect.height, dpr);
      canvas.width = textCanvas.width;
      canvas.height = textCanvas.height;
      canvas.getContext("2d")?.drawImage(textCanvas, 0, 0);
      return;
    }

    const program = compileFieldProgram(gl);
    if (!program) return;
    gl.useProgram(program);

    const loc = (name: string) => gl.getUniformLocation(program, name);
    const uTex = loc("uTex");
    const uRes = loc("uRes");
    const uTime = loc("uTime");
    const uDpr = loc("uDpr");
    const uMag = loc("uMag");
    const uRefract = loc("uRefract");
    const uFrost = loc("uFrost");
    const uBgLum = loc("uBgLum");
    const uMergeK = loc("uMergeK");
    const uAccentCount = loc("uAccentCount");
    const uAccents = loc("uAccents[0]");
    const uNodeCount = loc("uNodeCount");
    const uNodes = loc("uNodes[0]");
    const uMotions = loc("uMotions[0]");
    const uTints = loc("uTints[0]");
    const uProbe = loc("uProbe");
    const uRippleCount = loc("uRippleCount");
    const uRipples = loc("uRipples[0]");

    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.uniform1i(uTex, 0);

    gl.uniform1f(uMag, magnification);
    gl.uniform1f(uRefract, refraction);
    gl.uniform1f(uFrost, frost);
    gl.uniform1f(uBgLum, bgLum);
    gl.uniform1i(uAccentCount, accents.length);
    const accentData = new Float32Array(12);
    accents.forEach((c, i) => accentData.set(c, i * 3));
    gl.uniform3fv(uAccents, accentData);

    const tintData = new Float32Array(24);
    activeNodes.forEach((n, i) => {
      const rgb = hexToRgb(n.tint || "#60a5fa");
      tintData[i * 3 + 0] = rgb[0];
      tintData[i * 3 + 1] = rgb[1];
      tintData[i * 3 + 2] = rgb[2];
    });
    gl.uniform1i(uNodeCount, activeNodes.length);
    gl.uniform3fv(uTints, tintData);

    interface SimNode {
      id: string;
      x: number;
      y: number;
      homeX: number;
      homeY: number;
      vx: number;
      vy: number;
      r: number;
      dirX: number;
      dirY: number;
      stretch: number;
      wobble: number;
      wobbleVel: number;
      pressT0: number;
      dragging: boolean;
    }

    const simNodes: SimNode[] = activeNodes.map((n) => ({
      id: n.id,
      x: 0,
      y: 0,
      homeX: 0,
      homeY: 0,
      vx: 0,
      vy: 0,
      r: n.radius ?? 72,
      dirX: 0,
      dirY: 1,
      stretch: 0,
      wobble: 0,
      wobbleVel: 0,
      pressT0: -10,
      dragging: false,
    }));

    let dpr = 1;
    const syncAnchors = (initPos: boolean) => {
      const rect = container.getBoundingClientRect();
      const responsiveScale = rect.width < 520 ? Math.max(0.56, rect.width / 520) : 1;
      activeNodes.forEach((n, idx) => {
        const s = simNodes[idx];
        s.homeX = n.x * canvas.width;
        s.homeY = (1 - n.y) * canvas.height;
        s.r = (n.radius ?? 72) * responsiveScale * dpr;
        if (initPos) {
          s.x = s.homeX;
          s.y = s.homeY;
        }
      });
    };

    const uploadTexture = () => {
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, textCanvas);
      gl.generateMipmap(gl.TEXTURE_2D);
    };

    const resize = (first = false) => {
      const rect = container.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(rect.width * dpr));
      canvas.height = Math.max(1, Math.round(rect.height * dpr));
      gl.viewport(0, 0, canvas.width, canvas.height);
      paintBackdrop(rect.width, rect.height, dpr);
      uploadTexture();
      syncAnchors(first);
    };
    resize(true);

    let raf = 0;
    let wakeUntil = performance.now() + 900;
    const wake = (ms = 1200) => {
      wakeUntil = Math.max(wakeUntil, performance.now() + ms);
      if (!raf) raf = requestAnimationFrame(frame);
    };

    let resizeTimer = 0;
    const ro = new ResizeObserver(() => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        resize(false);
        wake(600);
      }, 150);
    });
    ro.observe(container);

    const toGl = (e: PointerEvent): [number, number] => {
      const rect = canvas.getBoundingClientRect();
      const sx = canvas.width / Math.max(rect.width, 1);
      const sy = canvas.height / Math.max(rect.height, 1);
      return [(e.clientX - rect.left) * sx, (rect.bottom - e.clientY) * sy];
    };

    const ripples: { x: number; y: number; t0: number; amp: number }[] = [];
    const nodeData = new Float32Array(8 * 4);
    const motionData = new Float32Array(8 * 4);
    const rippleData = new Float32Array(8 * 4);

    let dragIdx = -1;
    let dragOffX = 0;
    let dragOffY = 0;
    let dragDist = 0;
    let probeX = canvas.width * 0.5;
    let probeY = canvas.height * 0.5;
    let probeActive = false;
    let probePressing = false;
    let probeSmooth = 0;

    const onDown = (e: PointerEvent) => {
      const [gx, gy] = toGl(e);
      probeX = gx;
      probeY = gy;
      probeActive = true;
      probePressing = true;

      const now = performance.now() / 1000;
      ripples.push({ x: gx, y: gy, t0: now, amp: 1 });
      if (ripples.length > 8) ripples.shift();

      // Hit-test closest glass surface
      let best = -1;
      let bestDist = Infinity;
      simNodes.forEach((n, i) => {
        const d = Math.hypot(gx - n.x, gy - n.y);
        if (d <= n.r * 1.18 && d < bestDist) {
          best = i;
          bestDist = d;
        }
      });

      if (best >= 0) {
        dragIdx = best;
        dragDist = 0;
        simNodes[best].dragging = true;
        simNodes[best].pressT0 = now;
        dragOffX = gx - simNodes[best].x;
        dragOffY = gy - simNodes[best].y;
        try {
          canvas.setPointerCapture(e.pointerId);
        } catch {}
      }
      wake(1800);
    };

    const onMove = (e: PointerEvent) => {
      const [gx, gy] = toGl(e);
      const dx = gx - probeX;
      const dy = gy - probeY;
      probeX = gx;
      probeY = gy;
      probeActive = true;

      if (dragIdx >= 0) {
        dragDist += Math.hypot(dx, dy);
        const node = simNodes[dragIdx];
        const nextX = Math.max(node.r * 0.6, Math.min(canvas.width - node.r * 0.6, gx - dragOffX));
        const nextY = Math.max(node.r * 0.6, Math.min(canvas.height - node.r * 0.6, gy - dragOffY));
        node.vx = (nextX - node.x) * 24;
        node.vy = (nextY - node.y) * 24;
        node.x = nextX;
        node.y = nextY;
      }
      wake(1400);
    };

    const onUp = (e: PointerEvent) => {
      probePressing = false;
      if (dragIdx >= 0) {
        const released = simNodes[dragIdx];
        released.dragging = false;
        if (dragDist < 10 * dpr && onNodeClick) {
          onNodeClick(released.id);
        }
        dragIdx = -1;
      }
      try {
        if (canvas.hasPointerCapture(e.pointerId)) {
          canvas.releasePointerCapture(e.pointerId);
        }
      } catch {}
      wake(1400);
    };

    const onLeave = () => {
      probeActive = false;
      probePressing = false;
    };

    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);
    canvas.addEventListener("pointerleave", onLeave);

    let now = performance.now() / 1000;
    const t0 = now;
    let prev = now;

    function frame() {
      const ms = performance.now();
      now = ms / 1000;
      const dt = Math.min(Math.max(now - prev, 0.001), 0.05);
      prev = now;
      const time = now - t0;

      probeSmooth += ((probeActive ? 1 : 0) - probeSmooth) * Math.min(1, dt * 12);

      // 1. Pairwise surface tension attraction + collision displacement
      const tensionEnv = mergeRadius * dpr * 1.15;
      for (let i = 0; i < simNodes.length; i++) {
        for (let j = i + 1; j < simNodes.length; j++) {
          const a = simNodes[i];
          const b = simNodes[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.max(0.01, Math.hypot(dx, dy));
          const nx = dx / dist;
          const ny = dy / dist;
          const touchDist = (a.r + b.r) * 0.92;
          const gap = dist - touchDist;

          if (gap > 0 && gap < tensionEnv) {
            const pull = (1 - gap / tensionEnv) * 190 * dt;
            if (!a.dragging) {
              a.vx += nx * pull;
              a.vy += ny * pull;
            }
            if (!b.dragging) {
              b.vx -= nx * pull;
              b.vy -= ny * pull;
            }
          } else if (gap < 0) {
            const pen = -gap;
            const repel = Math.min(pen * 18, 950) * dt;
            if (a.dragging && !b.dragging) {
              b.x += nx * pen * 0.44;
              b.y += ny * pen * 0.44;
              b.vx += nx * repel * 1.6;
              b.vy += ny * repel * 1.6;
            } else if (b.dragging && !a.dragging) {
              a.x -= nx * pen * 0.44;
              a.y -= ny * pen * 0.44;
              a.vx -= nx * repel * 1.6;
              a.vy -= ny * repel * 1.6;
            } else {
              a.vx -= nx * repel;
              a.vy -= ny * repel;
              b.vx += nx * repel;
              b.vy += ny * repel;
            }
          }
        }
      }

      // 2. Damped restoring spring + squash/stretch + harmonic wobble
      let maxMotion = 0;
      simNodes.forEach((n, i) => {
        if (!n.dragging) {
          const ax = (n.homeX - n.x) * stiffness - n.vx * damping;
          const ay = (n.homeY - n.y) * stiffness - n.vy * damping;
          n.vx += ax * dt;
          n.vy += ay * dt;
          n.x += n.vx * dt;
          n.y += n.vy * dt;
        }

        const speed = Math.hypot(n.vx, n.vy);
        if (speed > 2) {
          n.dirX = n.vx / speed;
          n.dirY = n.vy / speed;
        }
        const stretchTarget = reducedMotion ? 0 : Math.min(speed / 3600, 0.36);
        n.stretch += (stretchTarget - n.stretch) * (1 - Math.exp(-13 * dt));

        const wobTarget = reducedMotion ? 0 : Math.min(speed / 1900, 0.9);
        n.wobbleVel += (wobTarget - n.wobble) * 38 * dt;
        n.wobbleVel *= Math.exp(-5.0 * dt);
        n.wobble = Math.max(0, Math.min(n.wobble + n.wobbleVel * dt, 1.1));

        const pressAge = now - n.pressT0;
        const press =
          !reducedMotion && pressAge < 1.1
            ? 1 - 0.14 * Math.exp(-pressAge * 10) * Math.cos(pressAge * 15)
            : 1;

        nodeData[i * 4 + 0] = n.x;
        nodeData[i * 4 + 1] = n.y;
        nodeData[i * 4 + 2] = n.r;
        nodeData[i * 4 + 3] = press;

        motionData[i * 4 + 0] = n.dirX;
        motionData[i * 4 + 1] = n.dirY;
        motionData[i * 4 + 2] = n.stretch;
        motionData[i * 4 + 3] = n.wobble;

        maxMotion = Math.max(maxMotion, speed, Math.hypot(n.x - n.homeX, n.y - n.homeY), n.wobble * 20);
      });

      // 3. Prune & pack ripples
      for (let i = ripples.length - 1; i >= 0; i--) {
        if (now - ripples[i].t0 > 2.8) ripples.splice(i, 1);
      }
      ripples.forEach((rp, i) => {
        rippleData[i * 4 + 0] = rp.x;
        rippleData[i * 4 + 1] = rp.y;
        rippleData[i * 4 + 2] = now - rp.t0;
        rippleData[i * 4 + 3] = rp.amp;
      });

      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uTime, time);
      gl.uniform1f(uDpr, dpr);
      gl.uniform1f(uMergeK, mergeRadius * dpr);
      gl.uniform4fv(uNodes, nodeData);
      gl.uniform4fv(uMotions, motionData);
      gl.uniform4f(uProbe, probeX, probeY, probeSmooth, probePressing ? 1 : 0);
      gl.uniform1i(uRippleCount, ripples.length);
      gl.uniform4fv(uRipples, rippleData);

      gl.drawArrays(gl.TRIANGLES, 0, 3);

      const keepAlive =
        dragIdx >= 0 ||
        probeSmooth > 0.02 ||
        ripples.length > 0 ||
        maxMotion > 0.35 ||
        ms < wakeUntil;

      if (keepAlive) {
        raf = requestAnimationFrame(frame);
      } else {
        raf = 0;
      }
    }

    raf = requestAnimationFrame(frame);

    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.clearTimeout(resizeTimer);
      ro.disconnect();
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
      canvas.removeEventListener("pointerleave", onLeave);
      gl.deleteTexture(texture);
      gl.deleteProgram(program);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    text?.join("\n"),
    subText,
    tagline,
    backgroundColor,
    textColor,
    accentsKey,
    nodesKey,
    magnification,
    refraction,
    frost,
    mergeRadius,
    stiffness,
    damping,
  ]);

  return (
    <div
      ref={containerRef}
      className={"relative h-full w-full overflow-hidden " + (className ?? "")}
    >
      <canvas
        ref={canvasRef}
        className="absolute inset-0 h-full w-full touch-none select-none"
        aria-hidden
      />
    </div>
  );
}
