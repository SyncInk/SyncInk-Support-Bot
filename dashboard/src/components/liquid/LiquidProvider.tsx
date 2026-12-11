"use client";

import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import { liquidEngine, type LiquidBodyRuntime } from "@/lib/liquid-physics";
import { LiquidFloatingDock } from "@/components/liquid/LiquidFloatingDock";
import { AmbientAuroraBackground } from "@/components/AmbientAuroraBackground";

interface LiquidContextValue {
  reducedMotion: boolean;
  webglActive: boolean;
  emitImpulse: (opts: {
    x: number;
    y: number;
    vx?: number;
    vy?: number;
    strength?: number;
    radius?: number;
  }) => void;
}

const LiquidContext = createContext<LiquidContextValue>({
  reducedMotion: false,
  webglActive: false,
  emitImpulse: () => {},
});

export function useLiquid() {
  return useContext(LiquidContext);
}

const AUTO_GLASS_SELECTOR =
  ".liquid-glass, .liquid-glass-btn, .liquid-glass-input, .glass-panel, .glass-card, .section-card, .metric-card, .panel-card, .server-card, .dialog-card, .action-button, .mk-card, .mk-panel, .mk-command-card, .mk-faq-item, .mk-link-card";

const MAX_BOXES = 28;

/**
 * Paint the EXACT pixel-matched static #050609 + 64px dark-grey square grid onto
 * the offscreen optical substrate texture (uploaded once on mount / debounced resize).
 * StarKnightt's Mipmapped TEXTURE_2D refraction samples this texture at curved bevels
 * and liquid bridges so background grid lines bend optically with crystal clarity.
 */
function paintStaticGridTexture(canvas: HTMLCanvasElement, vw: number, vh: number, dpr: number) {
  canvas.width = Math.max(1, Math.round(vw * dpr));
  canvas.height = Math.max(1, Math.round(vh * dpr));
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.scale(dpr, dpr);
  ctx.fillStyle = "#050609";
  ctx.fillRect(0, 0, vw, vh);

  const cell = 64;
  ctx.fillStyle = "rgba(255, 255, 255, 0.036)";
  for (let x = 0; x <= vw; x += cell) {
    ctx.fillRect(x, 0, 1, vh);
  }
  for (let y = 0; y <= vh; y += cell) {
    ctx.fillRect(0, y, vw, 1);
  }
}

/**
 * WebGL2 (#version 300 es) StarKnightt-Foundation Multi-Box Rounded-Rectangle Optical Shader:
 * - Zero-VBO fullscreen triangle from gl_VertexID
 * - Exact viewport top-left coordinates matching DOM `getBoundingClientRect()`
 * - Fast AABB bailout (`discard` outside boxes/bridges/ripples -> 100% untouched static background!)
 * - Precision flat-interior / curved-bevel rounded-rectangle SDF (`sdLiquidRect`)
 * - Adaptive polynomial cubic smooth-minimum (`sminCubic`) for approach -> bridge -> merge -> separation
 * - Velocity trailing stretch + press pulse compression + traveling Gaussian wave ripples
 * - Mipmapped 3-wavelength RGB chromatic dispersion + Schlick Fresnel & Blinn-Phong bevel highlights
 */
const VERTEX_SHADER_GL2 = `#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER_GL2 = `#version 300 es
precision highp float;
precision highp int;

uniform sampler2D uTex;
uniform vec2  uRes;
uniform float uDpr;
uniform int   uBoxCount;
uniform vec4  uBoxes[${MAX_BOXES}];    // xy = center px (top-left origin), zw = halfWidth, halfHeight
uniform vec4  uMeta[${MAX_BOXES}];     // x = cornerRadius px, y = pressScale, z = interactWeight (0..1), w = nestDepth
uniform vec4  uBridge[${MAX_BOXES}];   // x = mergeStrength (0..1), y = groupHash, z = hoverGlow (0..1), w = unused
uniform vec4  uMotions[${MAX_BOXES}];  // xy = velocity px/s, zw = lightLocal (-1..1)
uniform int   uRippleCount;
uniform vec4  uRipples[8];             // xy = origin px (top-left), z = age s, w = strength

out vec4 outColor;

float sminCubic(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / max(k, 0.0001);
  return min(a, b) - h * h * h * k * (1.0 / 6.0);
}

float sdLiquidRect(vec2 p, vec2 center, vec2 halfSize, vec4 meta, vec4 mot) {
  vec2 d = p - center;

  // Elastic trailing stretch in the direction of drag/motion (never warps content!)
  float speed = length(mot.xy);
  if (speed > 6.0) {
    vec2 vDir = mot.xy / speed;
    float along = dot(d, vDir);
    float trail = smoothstep(halfSize.x * 0.35, -halfSize.x * 1.05, along);
    d -= vDir * trail * min(20.0 * uDpr, speed * uDpr * 0.022);
  }

  // Volume-conserving press bounce & tiny hover tension bias
  d /= max(0.82, meta.y);

  float cr = min(meta.x, min(halfSize.x, halfSize.y));
  vec2 b = max(vec2(1.0), halfSize - vec2(cr));
  vec2 q = abs(d) - b;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - cr;
}

vec2 rippleOffset(vec2 p, out float rippleCrest) {
  vec2 off = vec2(0.0);
  rippleCrest = 0.0;
  for (int i = 0; i < 8; i++) {
    if (i >= uRippleCount) break;
    vec4 rp = uRipples[i];
    vec2 d = p - rp.xy;
    float dist = max(length(d), 1.0);
    float front = rp.z * 520.0 * uDpr;
    float x = (dist - front) / (86.0 * uDpr);
    float wave = sin(x * 6.2831853) * exp(-x * x * 3.0);
    float atten = exp(-rp.z * 2.5) * exp(-dist / (720.0 * uDpr));
    float amp = wave * atten * rp.w;
    off += (d / dist) * amp * 12.0 * uDpr;
    rippleCrest += wave * atten * rp.w;
  }
  return off;
}

vec3 sampleGridAt(vec2 topLeftPx) {
  vec2 uv = vec2(
    clamp(topLeftPx.x / max(uRes.x, 1.0), 0.0, 1.0),
    clamp(1.0 - topLeftPx.y / max(uRes.y, 1.0), 0.0, 1.0)
  );
  return texture(uTex, uv).rgb;
}

void evalOpticalFieldForPass(
  vec2 p,
  float targetNest,
  out float field,
  out float minHard,
  out vec2 localLight,
  out float hoverGlow,
  out float bridgeGlow
) {
  field = 1e6;
  minHard = 1e6;
  float bestW = -1.0;
  localLight = vec2(0.0, -0.4);
  hoverGlow = 0.0;
  float fieldBridge = 0.0;
  float fieldGroup = 0.0;
  int countAdded = 0;

  for (int i = 0; i < ${MAX_BOXES}; i++) {
    if (i >= uBoxCount) break;
    if (abs(uMeta[i].w - targetNest) > 0.2) continue;

    float di = sdLiquidRect(p, uBoxes[i].xy, uBoxes[i].zw, uMeta[i], uMotions[i]);
    minHard = min(minHard, di);

    float bi = uBridge[i].x;
    float gi = uBridge[i].y;
    float hi = max(uBridge[i].z, bi);

    if (di < 18.0 * uDpr && hi > bestW) {
      bestW = hi;
      localLight = uMotions[i].zw;
      hoverGlow = hi;
    }

    if (countAdded == 0) {
      field = di;
      fieldBridge = bi;
      fieldGroup = gi;
    } else {
      // Liquid meniscus bridge activates ONLY between siblings in the same group
      // that are actively dragged/colliding near contact — cleanly detaches to zero!
      float sameGrp = step(0.5, gi) * step(abs(gi - fieldGroup), 0.5);
      float bothClose = step(di, 26.0 * uDpr) * step(field, 26.0 * uDpr);
      float pairBridge = min(fieldBridge, bi) * sameGrp * bothClose;
      float kBridge = pairBridge * 24.0 * uDpr;
      field = kBridge > 0.5 ? sminCubic(field, di, kBridge) : min(field, di);
      if (di < field + 8.0 * uDpr) {
        fieldBridge = bi;
        fieldGroup = gi;
      }
    }
    countAdded++;
  }

  bridgeGlow = clamp((minHard - field) / (10.0 * uDpr), 0.0, 1.0);
}

float evalGlassHeightForPass(vec2 p, float targetNest, float rippleCrest) {
  float f;
  float minH;
  vec2 unusedL;
  float unusedHg;
  float unusedBg;
  evalOpticalFieldForPass(p, targetNest, f, minH, unusedL, unusedHg, unusedBg);

  float depth = max(0.0, -f) / uDpr;
  float bevelW = 15.0;
  float edgeT = clamp(depth / bevelW, 0.0, 1.0);
  float curve = sqrt(max(0.0, 1.0 - (1.0 - edgeT) * (1.0 - edgeT)));
  float height = curve * 11.5;

  float inside = smoothstep(1.5, -2.0, f / uDpr);
  return height + rippleCrest * 3.8 * inside;
}

vec4 shadeGlassPass(
  vec2 p,
  vec2 roff,
  float rippleCrest,
  float targetNest,
  vec3 underBg
) {
  float field;
  float minHard;
  vec2 lightShift;
  float hoverGlow;
  float bridgeGlow;
  evalOpticalFieldForPass(p, targetNest, field, minHard, lightShift, hoverGlow, bridgeGlow);

    float aa = 1.15 * uDpr;
  float inside = smoothstep(aa, -aa, field);
  float shadowBand = smoothstep(9.0 * uDpr, 0.0, field) * (1.0 - inside) * 0.24;
  if (inside <= 0.002 && shadowBand <= 0.002) return vec4(0.0);

  vec3 glassCol = vec3(0.0);
  if (inside > 0.002) {
    float eps = 1.4 * uDpr;
    float hR = evalGlassHeightForPass(p + vec2(eps, 0.0), targetNest, rippleCrest);
    float hL = evalGlassHeightForPass(p - vec2(eps, 0.0), targetNest, rippleCrest);
    float hD = evalGlassHeightForPass(p + vec2(0.0, eps), targetNest, rippleCrest);
    float hU = evalGlassHeightForPass(p - vec2(0.0, eps), targetNest, rippleCrest);

    float dhdx = (hR - hL) / max(0.001, 2.0 * (eps / uDpr));
    float dhdy = (hD - hU) / max(0.001, 2.0 * (eps / uDpr));
    vec3 N = normalize(vec3(-dhdx * 0.72, -dhdy * 0.72, 1.0));
    vec3 V = vec3(0.0, 0.0, 1.0);

    vec2 refrVec = N.xy * (19.0 * uDpr);
    float ca = 0.14;
    vec2 uvG = p + roff + refrVec;
    vec2 uvR = p + roff + refrVec * (1.0 - ca);
    vec2 uvB = p + roff + refrVec * (1.0 + ca);

    vec3 refracted = vec3(
      sampleGridAt(uvR).r,
      sampleGridAt(uvG).g,
      sampleGridAt(uvB).b
    );

    // Subtle secondary crystal clarity when layered over parent glass panel
    refracted = mix(refracted, underBg * 1.04 + vec3(0.008), targetNest * 0.35);

    // Strictly rim-confined optical lighting (prevents flat interior whiteout!)
    float depth = max(0.0, -field) / uDpr;
    float rimMask = 1.0 - smoothstep(0.0, 14.0, depth);
    float bevelCurve = clamp(length(N.xy) * 2.2, 0.0, 1.0);

    vec2 rimDir = normalize(N.xy + vec2(1e-4));
    vec2 ptrDir = normalize(vec2(-0.32 + lightShift.x * 0.65, -0.52 + lightShift.y * 0.55) + vec2(1e-4));
    float dirRimMatch = max(0.0, dot(rimDir, -ptrDir));
    float rimArc = pow(dirRimMatch, 5.0) * bevelCurve;

    float cosTheta = clamp(dot(N, V), 0.0, 1.0);
    float fresnel = pow(1.0 - cosTheta, 3.6) * rimMask;

    glassCol = refracted;
    glassCol += vec3(0.90, 0.95, 1.0) * (0.012 + hoverGlow * 0.010);
    glassCol += vec3(0.84, 0.92, 1.0) * fresnel * (0.24 + hoverGlow * 0.10);
    glassCol += vec3(0.96, 0.98, 1.0) * rimArc * (0.22 + hoverGlow * 0.16);
    glassCol += vec3(0.82, 0.91, 1.0) * smoothstep(1.6 * uDpr, 0.0, abs(field)) * (0.14 + (0.12 + 0.10 * hoverGlow) * pow(dirRimMatch, 3.0));
    glassCol += vec3(0.82, 0.92, 1.0) * bridgeGlow * 0.08 * rimMask;
    glassCol += vec3(0.75, 0.88, 1.0) * max(0.0, rippleCrest) * 0.08;
  }

  float alpha = max(inside, shadowBand);
  return vec4(glassCol * inside, alpha);
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);

  bool nearAny = false;
  float pad = 34.0 * uDpr;
  for (int i = 0; i < ${MAX_BOXES}; i++) {
    if (i >= uBoxCount) break;
    vec2 c = uBoxes[i].xy;
    vec2 h = uBoxes[i].zw + vec2(pad);
    if (abs(p.x - c.x) <= h.x && abs(p.y - c.y) <= h.y) {
      nearAny = true;
      break;
    }
  }
  if (!nearAny) discard;

  float rippleCrest;
  vec2 roff = rippleOffset(p, rippleCrest);
  vec3 staticBg = sampleGridAt(p);

  // Pass 0: Top-level glass containers & panels
  vec4 basePass = shadeGlassPass(p, roff, rippleCrest, 0.0, staticBg);

  // Pass 1: Nested interactive child cards, feature boxes & buttons layered crisp above Pass 0
  vec3 midBg = basePass.a > 0.005 ? basePass.rgb + staticBg * (1.0 - basePass.a) : staticBg;
  vec4 childPass = shadeGlassPass(p, roff, rippleCrest, 1.0, midBg);

  vec3 outRgb = childPass.rgb + basePass.rgb * (1.0 - childPass.a);
  float outA = clamp(childPass.a + basePass.a * (1.0 - childPass.a), 0.0, 1.0);
  if (outA <= 0.002) discard;
  outColor = vec4(outRgb, outA);
}
`;

const VERTEX_SHADER_GL1 = `
  attribute vec2 a_pos;
  void main() {
    gl_Position = vec4(a_pos, 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER_GL1 = `
  precision highp float;
  uniform sampler2D u_tex;
  uniform vec2  u_res;
  uniform float u_dpr;
  uniform int   u_boxCount;
  uniform vec4  u_boxes[${MAX_BOXES}];
  uniform vec4  u_meta[${MAX_BOXES}];

  float sdRect(vec2 p, vec2 c, vec2 h, float r) {
    vec2 q = abs(p - c) - max(vec2(1.0), h - vec2(r));
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }

  void main() {
    vec2 p = vec2(gl_FragCoord.x, u_res.y - gl_FragCoord.y);
    float d = 1e6;
    float hGlow = 0.0;
    for (int i = 0; i < ${MAX_BOXES}; i++) {
      if (i >= u_boxCount) break;
      float di = sdRect(p, u_boxes[i].xy, u_boxes[i].zw, u_meta[i].x);
      if (di < 12.0 * u_dpr && u_meta[i].z > hGlow) hGlow = u_meta[i].z;
      d = min(d, di);
    }
    float inside = smoothstep(1.5 * u_dpr, -1.5 * u_dpr, d);
    if (inside <= 0.005) discard;
    float edgeT = clamp(max(0.0, -d) / (14.0 * u_dpr), 0.0, 1.0);
    float fres = pow(1.0 - edgeT, 2.2);
    vec2 uv = vec2(clamp(p.x / max(u_res.x, 1.0), 0.0, 1.0), clamp(1.0 - p.y / max(u_res.y, 1.0), 0.0, 1.0));
    vec3 col = texture2D(u_tex, uv).rgb * 1.1 + vec3(0.024) + vec3(0.85, 0.92, 1.0) * fres * (0.24 + hGlow * 0.14);
    gl_FragColor = vec4(col * inside, inside);
  }
`;

function LiquidOpticalCanvas({
  reducedMotion,
  onStatus,
}: {
  reducedMotion: boolean;
  onStatus: (active: boolean) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [backend, setBackend] = useState<"webgl2" | "webgl1" | "fallback">("webgl2");
  const statusRef = useRef(onStatus);
  statusRef.current = onStatus;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      statusRef.current(false);
      setBackend("fallback");
      return;
    }

    const opts: WebGLContextAttributes = {
      alpha: true,
      premultipliedAlpha: true,
      antialias: true,
      depth: false,
      stencil: false,
      powerPreference: "high-performance",
      preserveDrawingBuffer: false,
    };

    const gl2 = canvas.getContext("webgl2", opts);
    const isWebGL2 = Boolean(gl2);
    const gl: WebGL2RenderingContext | WebGLRenderingContext | null =
      gl2 || canvas.getContext("webgl", opts);

    if (!gl) {
      statusRef.current(false);
      setBackend("fallback");
      return;
    }

    const compile = (type: number, src: string) => {
      const sh = gl.createShader(type);
      if (!sh) return null;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        console.error("LiquidOpticalCanvas shader error:", gl.getShaderInfoLog(sh));
        gl.deleteShader(sh);
        return null;
      }
      return sh;
    };

    const vs = compile(gl.VERTEX_SHADER, isWebGL2 ? VERTEX_SHADER_GL2 : VERTEX_SHADER_GL1);
    const fs = compile(gl.FRAGMENT_SHADER, isWebGL2 ? FRAGMENT_SHADER_GL2 : FRAGMENT_SHADER_GL1);
    if (!vs || !fs) {
      statusRef.current(false);
      setBackend("fallback");
      return;
    }

    const prog = gl.createProgram();
    if (!prog) {
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      statusRef.current(false);
      setBackend("fallback");
      return;
    }
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.error("LiquidOpticalCanvas link error:", gl.getProgramInfoLog(prog));
      gl.deleteProgram(prog);
      statusRef.current(false);
      setBackend("fallback");
      return;
    }

    gl.useProgram(prog);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0);

    statusRef.current(true);
    setBackend(isWebGL2 ? "webgl2" : "webgl1");

    let buf: WebGLBuffer | null = null;
    if (!isWebGL2) {
      buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
        gl.STATIC_DRAW
      );
      const aPos = gl.getAttribLocation(prog, "a_pos");
      gl.enableVertexAttribArray(aPos);
      gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
    }

    const gridCanvas = document.createElement("canvas");
    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    const loc = (name: string) => gl.getUniformLocation(prog, name);
    const uTex = isWebGL2 ? loc("uTex") : loc("u_tex");
    const uRes = isWebGL2 ? loc("uRes") : loc("u_res");
    const uDpr = isWebGL2 ? loc("uDpr") : loc("u_dpr");
    const uBoxCount = isWebGL2 ? loc("uBoxCount") : loc("u_boxCount");
    const uBoxes = isWebGL2 ? loc("uBoxes[0]") : loc("u_boxes[0]");
    const uMeta = isWebGL2 ? loc("uMeta[0]") : loc("u_meta[0]");
    const uBridge = isWebGL2 ? loc("uBridge[0]") : null;
    const uMotions = isWebGL2 ? loc("uMotions[0]") : null;
    const uRippleCount = isWebGL2 ? loc("uRippleCount") : null;
    const uRipples = isWebGL2 ? loc("uRipples[0]") : null;
    if (uTex) gl.uniform1i(uTex, 0);

    let dpr = 1;
    let width = 1;
    let height = 1;

    const uploadGridTex = () => {
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, gridCanvas);
      gl.generateMipmap(gl.TEXTURE_2D);
    };

    const syncSize = () => {
      const crect = canvas.getBoundingClientRect();
      const vw = Math.max(1, crect.width || document.documentElement.clientWidth || window.innerWidth);
      const vh = Math.max(1, crect.height || window.innerHeight);
      dpr = Math.min(window.devicePixelRatio || 1, vw < 768 ? 1.1 : 1.5);
      width = Math.max(1, Math.round(vw * dpr));
      height = Math.max(1, Math.round(vh * dpr));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
        gl.viewport(0, 0, width, height);
      }
      paintStaticGridTexture(gridCanvas, vw, vh, dpr);
      uploadGridTex();
    };
    syncSize();

    const boxesArr = new Float32Array(MAX_BOXES * 4);
    const metaArr = new Float32Array(MAX_BOXES * 4);
    const bridgeArr = new Float32Array(MAX_BOXES * 4);
    const motionArr = new Float32Array(MAX_BOXES * 4);
    const rippleArr = new Float32Array(8 * 4);
    let drawPending = false;

    const renderOnce = (fromStep = false) => {
      drawPending = false;
      if (document.hidden) return;

      const ms = performance.now();
      const crect = canvas.getBoundingClientRect();
      const vw = Math.max(1, crect.width || document.documentElement.clientWidth || window.innerWidth);
      const vh = Math.max(1, crect.height || window.innerHeight);
      const sx = width / vw;
      const sy = height / vh;

      const bodies: LiquidBodyRuntime[] = liquidEngine.getVisiblePageBodies(
        MAX_BOXES,
        crect.left,
        crect.top,
        vw,
        vh,
        fromStep
      );
      boxesArr.fill(0);
      metaArr.fill(0);
      bridgeArr.fill(0);
      motionArr.fill(0);
      rippleArr.fill(0);

      for (let i = 0; i < bodies.length; i++) {
        const b = bodies[i];
        b.config.element.dataset.lgGl = "true";
        boxesArr[i * 4 + 0] = (b.cx + b.dx) * sx;
        boxesArr[i * 4 + 1] = (b.cy + b.dy) * sy;
        boxesArr[i * 4 + 2] = (b.width * 0.5) * b.sx * sx;
        boxesArr[i * 4 + 3] = (b.height * 0.5) * b.sy * sy;

        metaArr[i * 4 + 0] = b.cornerRadius * dpr;
        metaArr[i * 4 + 1] = reducedMotion ? 1 : b.pressScale;
        metaArr[i * 4 + 2] = reducedMotion ? 0 : b.interactWeight;
        metaArr[i * 4 + 3] = b.nestDepth;

        bridgeArr[i * 4 + 0] = reducedMotion ? 0 : b.mergeStrength;
        bridgeArr[i * 4 + 1] = b.groupHash;
        bridgeArr[i * 4 + 2] = reducedMotion ? 0 : b.glow;
        bridgeArr[i * 4 + 3] = 0;

        motionArr[i * 4 + 0] = reducedMotion ? 0 : b.vx;
        motionArr[i * 4 + 1] = reducedMotion ? 0 : b.vy;
        motionArr[i * 4 + 2] = reducedMotion ? 0 : b.localX;
        motionArr[i * 4 + 3] = reducedMotion ? -0.4 : b.localY;
      }

      const impulses = liquidEngine.getImpulses();
      let rCount = 0;
      if (!reducedMotion) {
        for (let i = impulses.length - 1; i >= 0 && rCount < 8; i--) {
          const imp = impulses[i];
          const age = (ms - imp.bornAt) * 0.001;
          if (age >= 0 && age < 1.35) {
            rippleArr[rCount * 4 + 0] = (imp.x - crect.left) * sx;
            rippleArr[rCount * 4 + 1] = (imp.y - crect.top) * sy;
            rippleArr[rCount * 4 + 2] = age;
            rippleArr[rCount * 4 + 3] = imp.strength;
            rCount++;
          }
        }
      }

      gl.clear(gl.COLOR_BUFFER_BIT);
      if (bodies.length > 0 || rCount > 0) {
        if (uRes) gl.uniform2f(uRes, width, height);
        if (uDpr) gl.uniform1f(uDpr, dpr);
        if (uBoxCount) gl.uniform1i(uBoxCount, bodies.length);
        if (uBoxes) gl.uniform4fv(uBoxes, boxesArr);
        if (uMeta) gl.uniform4fv(uMeta, metaArr);
        if (uBridge) gl.uniform4fv(uBridge, bridgeArr);
        if (uMotions) gl.uniform4fv(uMotions, motionArr);
        if (uRippleCount) gl.uniform1i(uRippleCount, rCount);
        if (uRipples) gl.uniform4fv(uRipples, rippleArr);
        gl.drawArrays(gl.TRIANGLES, 0, isWebGL2 ? 3 : 6);
      }
    };

    const scheduleRender = () => {
      if (!drawPending) {
        drawPending = true;
        requestAnimationFrame(() => renderOnce(false));
      }
    };

    // Render synchronously on scroll/physics wake to eliminate 1-frame compositor lag!
    const unsubRender = liquidEngine.subscribeGlRender(renderOnce);

    let resizeTimer = 0;
    const onResize = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        syncSize();
        scheduleRender();
      }, 140);
    };

    window.addEventListener("resize", onResize, { passive: true });
    scheduleRender();

    return () => {
      unsubRender();
      window.clearTimeout(resizeTimer);
      window.removeEventListener("resize", onResize);
      gl.deleteTexture(tex);
      if (buf) gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
    };
  }, [reducedMotion]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-gl-backend={backend}
      className="fixed inset-0 w-full h-full pointer-events-none z-[1]"
    />
  );
}

/**
 * Automatic DOM Discovery & Body Lifecycle Binding:
 * Binds any UI container using `.liquid-glass`, `.glass-panel`, `.glass-card`,
 * `.mk-card`, `.metric-card`, `.section-card`, `.liquid-glass-input`, etc.
 * that wasn't already mounted via `<LiquidGlass>` or `<LiquidButton>`, so EVERY
 * card, search bar, feature box, and dashboard widget renders real optical glass.
 */
function useAutoLiquidDomBinding(reducedMotion: boolean) {
  useEffect(() => {
    if (typeof window === "undefined") return;

    const cleanups = new Map<HTMLElement, () => void>();
    let seq = 0;

    const bindElement = (el: HTMLElement) => {
      if (liquidEngine.hasBoundElement(el) || cleanups.has(el)) return;
      if (el.hasAttribute("data-lg-manual") || el.closest("[data-lg-manual]")) return;

      const isInput =
        el.tagName === "INPUT" ||
        el.tagName === "TEXTAREA" ||
        el.tagName === "SELECT" ||
        el.classList.contains("liquid-glass-input");

      // Structural containers (footer, tables, FAQ boxes, panels, accordions, buttons) stay CSS-bound
      // so fast scrolling & height accordions remain 100% locked to the GPU compositor with zero misalignment!
      const id = `auto-lg-${++seq}`;
      const unregister = liquidEngine.registerBody({
        id,
        element: el,
        renderBackend: "css",
        draggable: false,
        collision: false,
        elastic: false,
        magnetic: !isInput,
      });
      cleanups.set(el, unregister);
    };

    const scanAll = () => {
      const nodes = document.querySelectorAll<HTMLElement>(AUTO_GLASS_SELECTOR);
      nodes.forEach((node) => bindElement(node));
      liquidEngine.invalidateBounds();
      liquidEngine.notifyGlCanvas();
    };

    scanAll();

    let scanTimer = 0;
    const debouncedScan = () => {
      window.clearTimeout(scanTimer);
      scanTimer = window.setTimeout(scanAll, 90);
    };

    const nodeContainsGlass = (node: Node): boolean => {
      if (!(node instanceof HTMLElement)) return false;
      if (node.matches?.(AUTO_GLASS_SELECTOR)) return true;
      return Boolean(node.querySelector?.(AUTO_GLASS_SELECTOR));
    };

    const mo = new MutationObserver((mutations) => {
      let relevant = false;
      for (const m of mutations) {
        if (m.type === "childList") {
          m.removedNodes.forEach((n) => {
            if (n instanceof HTMLElement) {
              if (cleanups.has(n)) {
                cleanups.get(n)?.();
                cleanups.delete(n);
                relevant = true;
              }
              if (n.querySelector) {
                n.querySelectorAll<HTMLElement>(AUTO_GLASS_SELECTOR).forEach((child) => {
                  cleanups.get(child)?.();
                  cleanups.delete(child);
                  relevant = true;
                });
              }
            }
          });
          m.addedNodes.forEach((n) => {
            if (nodeContainsGlass(n)) relevant = true;
          });
        }
      }
      if (relevant) debouncedScan();
    });

    mo.observe(document.body, { childList: true, subtree: true });

    let roTimer = 0;
    let lastBodyW = document.body.clientWidth;
    let lastBodyH = document.body.scrollHeight;
    const ro = new ResizeObserver(() => {
      const nextW = document.body.clientWidth;
      const nextH = document.body.scrollHeight;
      if (Math.abs(nextW - lastBodyW) <= 2 && Math.abs(nextH - lastBodyH) <= 2) return;
      lastBodyW = nextW;
      lastBodyH = nextH;
      window.clearTimeout(roTimer);
      roTimer = window.setTimeout(() => {
        liquidEngine.invalidateBounds();
        liquidEngine.notifyGlCanvas();
      }, 110);
    });
    ro.observe(document.body);

    const onPointerDownRipple = (e: PointerEvent) => {
      if (reducedMotion) return;
      const target = (e.target as HTMLElement | null)?.closest?.(AUTO_GLASS_SELECTOR) as HTMLElement | null;
      if (!target) return;
      const rect = target.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const rx = ((e.clientX - rect.left) / rect.width) * 100;
      const ry = ((e.clientY - rect.top) / rect.height) * 100;
      target.style.setProperty("--lg-ripple-x", `${rx.toFixed(1)}%`);
      target.style.setProperty("--lg-ripple-y", `${ry.toFixed(1)}%`);
      target.classList.remove("lg-rippling");
      requestAnimationFrame(() => target.classList.add("lg-rippling"));
    };

    window.addEventListener("pointerdown", onPointerDownRipple, { passive: true });

    return () => {
      window.clearTimeout(scanTimer);
      window.clearTimeout(roTimer);
      window.removeEventListener("pointerdown", onPointerDownRipple);
      mo.disconnect();
      ro.disconnect();
      cleanups.forEach((fn) => fn());
      cleanups.clear();
    };
  }, [reducedMotion]);
}

export function LiquidProvider({ children }: { children: React.ReactNode }) {
  const [reducedMotion, setReducedMotion] = useState(false);
  const [webglActive, setWebglActive] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (!mq) return;
    setReducedMotion(mq.matches);
    const handler = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener?.("change", handler);
    return () => mq.removeEventListener?.("change", handler);
  }, []);

  useAutoLiquidDomBinding(reducedMotion);

  const emitImpulse = React.useCallback(
    (opts: { x: number; y: number; vx?: number; vy?: number; strength?: number; radius?: number }) => {
      liquidEngine.emitImpulse(opts);
    },
    []
  );

  return (
    <LiquidContext.Provider value={{ reducedMotion, webglActive, emitImpulse }}>
      {/* Layer 1: Logo-Hue Ambient Aurora Mesh Background + Scroll Parallax */}
      <AmbientAuroraBackground />

      {/* Layer 2: Fixed Viewport WebGL2 StarKnightt Multi-Box Optical Glass Renderer */}
      <LiquidOpticalCanvas reducedMotion={reducedMotion} onStatus={setWebglActive} />

      {/* Layer 3: Sharp, Undistorted Content Layer */}
      <div className="relative z-10 min-h-screen flex flex-col">
        {children}
        <LiquidFloatingDock />
      </div>
    </LiquidContext.Provider>
  );
}
