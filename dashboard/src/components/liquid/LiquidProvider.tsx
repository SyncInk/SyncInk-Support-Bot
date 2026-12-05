"use client";

import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import { liquidEngine, type LiquidImpulse } from "@/lib/liquid-physics";
import { LiquidFloatingDock } from "@/components/liquid/LiquidFloatingDock";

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

/**
 * WebGL2 (#version 300 es) Continuous Flowing Liquid Obsidian Field:
 * - Zero-VBO fullscreen triangle from gl_VertexID
 * - Smooth domain-warped optical silk waves & drifting caustic ribbons behind transparent boxes
 * - Gentle scroll depth parallax + tap/click expanding water ripples (ZERO cursor lens/circle)
 * - Locked 60 FPS lightweight shader + static frame when prefers-reduced-motion is set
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

uniform vec2  uRes;
uniform float uTime;
uniform float uDpr;
uniform float uScroll;
uniform int   uRippleCount;
uniform vec4  uRipples[8]; // xy: origin (device px), z: age s, w: strength

out vec4 outColor;

vec2 rippleOffset(vec2 frag, out float rippleCrest) {
  vec2 off = vec2(0.0);
  rippleCrest = 0.0;
  for (int i = 0; i < 8; i++) {
    if (i >= uRippleCount) break;
    vec4 rp = uRipples[i];
    vec2 d = frag - rp.xy;
    float dist = max(length(d), 1.0);
    float front = rp.z * 540.0 * uDpr;
    float x = (dist - front) / (96.0 * uDpr);
    float wave = sin(x * 6.2831853) * exp(-x * x * 2.8);
    float atten = exp(-rp.z * 2.15) * exp(-dist / (920.0 * uDpr));
    float amp = wave * atten * rp.w;
    off += (d / dist) * amp * 13.0 * uDpr;
    rippleCrest += max(0.0, wave) * atten * rp.w;
  }
  return off;
}

vec3 sampleLiquidBackdrop(vec2 frag, vec2 p, float t, float scrollPhase, vec2 rippleOff) {
  // Smooth domain-warped fluid field driving both organic grid refraction & SyncInk logo-gradient currents
  vec2 q = vec2(
    sin(p.y * 1.45 + t * 0.36 + scrollPhase * 0.55) + 0.50 * cos(p.x * 1.85 - t * 0.28),
    cos(p.x * 1.35 - t * 0.32 - scrollPhase * 0.42) + 0.50 * sin(p.y * 1.65 + t * 0.30)
  );

  vec2 w = p + q * 0.30;
  float driftA = sin(w.x * 2.25 + w.y * 1.40 + t * 0.50 + scrollPhase);
  float driftB = cos(w.y * 2.05 - w.x * 1.55 - t * 0.40 + scrollPhase * 0.7);
  float silk = 0.5 + 0.5 * sin(driftA * 1.30 + driftB * 1.15);

  float ridge = smoothstep(0.70, 0.97, 1.0 - abs(sin(w.x * 1.80 - w.y * 1.20 + t * 0.44)));
  float secondaryFlow = 0.5 + 0.5 * cos((w.x + w.y) * 1.65 - t * 0.36);

  // SyncInk obsidian canvas (#04050b) infused subtly with logo gradient colors (#5865F2 -> #8B5CF6 -> #C4B5FD)
  vec3 obsidianBase = vec3(0.0157, 0.0196, 0.0431);
  vec3 logoIndigo = vec3(0.345, 0.396, 0.949);
  vec3 logoViolet = vec3(0.545, 0.361, 0.965);
  vec3 logoLavender = vec3(0.769, 0.710, 0.992);

  vec3 col = obsidianBase;
  col += logoIndigo * smoothstep(0.24, 0.92, silk) * 0.085;
  col += logoViolet * smoothstep(0.42, 0.96, secondaryFlow) * 0.075;
  col += logoLavender * ridge * 0.048;

  // Overhead subtle violet-indigo zenith ambient veil keeping hero crisp & deep obsidian
  float zenith = smoothstep(1.05, -0.35, p.y);
  col += mix(logoIndigo, logoViolet, clamp(p.x * 0.5 + 0.5, 0.0, 1.0)) * zenith * 0.042;

  // Clean 48px optical architectural drafting grid gently warped by the fluid currents & tap ripples
  float stepPx = 48.0 * uDpr;
  vec2 liquidWarp = q * (4.2 * uDpr);
  vec2 gCoord = frag + rippleOff + liquidWarp + vec2(0.0, scrollPhase * 120.0 * uDpr);
  vec2 cell = abs(fract(gCoord / stepPx - 0.5) - 0.5) * stepPx;
  float lineMask = 1.0 - smoothstep(0.0, max(1.15, 1.05 * uDpr), min(cell.x, cell.y));

  // Micro cross-ticks at alternate intersections matching StarKnightt / SyncInk optical stage
  vec2 majorCoord = gCoord + stepPx * 0.5;
  vec2 mCell = abs(fract(majorCoord / (stepPx * 2.0) - 0.5) - 0.5) * (stepPx * 2.0);
  float crossMask =
    (1.0 - smoothstep(0.0, max(1.1, 1.0 * uDpr), mCell.x)) * step(mCell.y, 4.0 * uDpr) +
    (1.0 - smoothstep(0.0, max(1.1, 1.0 * uDpr), mCell.y)) * step(mCell.x, 4.0 * uDpr);
  crossMask = min(1.0, crossMask);

  vec3 gridTint = mix(vec3(0.58, 0.64, 0.76), logoLavender, ridge * 0.45);
  col = mix(col, col + gridTint * 0.055, lineMask * 0.85);
  col = mix(col, col + logoLavender * 0.075, crossMask * 0.75);

  float vig = smoothstep(1.45, 0.25, length(p * vec2(0.75, 0.85)));
  col *= (0.76 + 0.24 * vig);

  return col;
}

void main() {
  vec2 frag = gl_FragCoord.xy;
  float rippleCrest;
  vec2 roff = rippleOffset(frag, rippleCrest);

  float minDim = max(min(uRes.x, uRes.y), 1.0);
  vec2 p = ((frag + roff) - uRes * 0.5) / minDim;

  vec3 col = sampleLiquidBackdrop(frag, p, uTime, uScroll, roff);

  // Subtle violet-indigo chromatic dispersion shimmer along expanding tap wave rings
  if (rippleCrest > 0.01) {
    vec2 shift = normalize(roff + vec2(0.0001)) * (4.0 * uDpr * rippleCrest);
    float r = sampleLiquidBackdrop(frag + shift, p + shift / minDim, uTime, uScroll, roff).r;
    float b = sampleLiquidBackdrop(frag - shift, p - shift / minDim, uTime, uScroll, roff).b;
    col = mix(col, vec3(r, col.g, b), min(0.65, rippleCrest));
    col += vec3(0.45, 0.34, 0.92) * rippleCrest * 0.14;
  }

  outColor = vec4(col, 1.0);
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
  uniform vec2 u_res;
  uniform float u_time;
  uniform float u_dpr;
  uniform float u_scroll;
  uniform vec4 u_ripples[8];
  uniform int u_rippleCount;

  void main() {
    vec2 frag = gl_FragCoord.xy;
    vec2 off = vec2(0.0);
    float crest = 0.0;
    for (int i = 0; i < 8; i++) {
      if (i >= u_rippleCount) break;
      vec4 rp = u_ripples[i];
      vec2 d = frag - rp.xy;
      float dist = max(length(d), 1.0);
      float front = rp.z * 540.0 * u_dpr;
      float x = (dist - front) / (96.0 * u_dpr);
      float wave = sin(x * 6.2831853) * exp(-x * x * 2.8);
      float atten = exp(-rp.z * 2.15) * exp(-dist / (920.0 * u_dpr));
      float amp = wave * atten * rp.w;
      off += (d / dist) * amp * 13.0 * u_dpr;
      crest += max(0.0, wave) * atten * rp.w;
    }

    float minDim = max(min(u_res.x, u_res.y), 1.0);
    vec2 p = ((frag + off) - u_res * 0.5) / minDim;

    vec2 q = vec2(
      sin(p.y * 1.45 + u_time * 0.34 + u_scroll * 0.55) + 0.5 * cos(p.x * 1.9 - u_time * 0.27),
      cos(p.x * 1.35 - u_time * 0.31 - u_scroll * 0.42) + 0.5 * sin(p.y * 1.7 + u_time * 0.29)
    );
    vec2 w = p + q * 0.32;
    float silk = 0.5 + 0.5 * sin(sin(w.x * 2.35 + w.y * 1.45 + u_time * 0.52 + u_scroll) * 1.35 + cos(w.y * 2.15 - w.x * 1.65 - u_time * 0.41) * 1.15);
    float ridge = smoothstep(0.70, 0.97, 1.0 - abs(sin(w.x * 1.80 - w.y * 1.20 + u_time * 0.44)));

    vec3 col = vec3(0.0157, 0.0196, 0.0431);
    col += vec3(0.345, 0.396, 0.949) * silk * 0.08;
    col += vec3(0.545, 0.361, 0.965) * ridge * 0.06;

    float stepPx = 48.0 * u_dpr;
    vec2 gCoord = frag + off + q * (4.0 * u_dpr) + vec2(0.0, u_scroll * 120.0 * u_dpr);
    vec2 cell = abs(fract(gCoord / stepPx - 0.5) - 0.5) * stepPx;
    float lineMask = 1.0 - smoothstep(0.0, max(1.15, 1.05 * u_dpr), min(cell.x, cell.y));
    col += vec3(0.58, 0.64, 0.76) * 0.05 * lineMask;
    col += vec3(0.45, 0.34, 0.92) * crest * 0.14;
    gl_FragColor = vec4(col, 1.0);
  }
`;

function LiquidAmbientCanvas({
  reducedMotion,
  onStatus,
}: {
  reducedMotion: boolean;
  onStatus: (active: boolean) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [backend, setBackend] = useState<"webgl2" | "webgl1" | "fallback">("webgl2");

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      onStatus(false);
      setBackend("fallback");
      return;
    }

    const opts: WebGLContextAttributes = {
      alpha: false,
      antialias: false,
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
      onStatus(false);
      setBackend("fallback");
      return;
    }

    const compile = (type: number, src: string) => {
      const sh = gl.createShader(type);
      if (!sh) return null;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        console.error("LiquidAmbientCanvas shader error:", gl.getShaderInfoLog(sh));
        gl.deleteShader(sh);
        return null;
      }
      return sh;
    };

    const vs = compile(gl.VERTEX_SHADER, isWebGL2 ? VERTEX_SHADER_GL2 : VERTEX_SHADER_GL1);
    const fs = compile(gl.FRAGMENT_SHADER, isWebGL2 ? FRAGMENT_SHADER_GL2 : FRAGMENT_SHADER_GL1);
    if (!vs || !fs) {
      onStatus(false);
      setBackend("fallback");
      return;
    }

    const prog = gl.createProgram();
    if (!prog) {
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      onStatus(false);
      setBackend("fallback");
      return;
    }
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.error("LiquidAmbientCanvas link error:", gl.getProgramInfoLog(prog));
      gl.deleteProgram(prog);
      onStatus(false);
      setBackend("fallback");
      return;
    }

    gl.useProgram(prog);
    onStatus(true);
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

    const loc = (name: string) => gl.getUniformLocation(prog, name);
    const uRes = isWebGL2 ? loc("uRes") : loc("u_res");
    const uTime = isWebGL2 ? loc("uTime") : loc("u_time");
    const uDpr = isWebGL2 ? loc("uDpr") : loc("u_dpr");
    const uScroll = isWebGL2 ? loc("uScroll") : loc("u_scroll");
    const uRippleCount = isWebGL2 ? loc("uRippleCount") : loc("u_rippleCount");
    const uRipples = isWebGL2 ? loc("uRipples[0]") : loc("u_ripples[0]");

    let dpr = 1;
    let width = 1;
    let height = 1;

    const syncSize = () => {
      const vw = Math.max(1, window.innerWidth);
      const vh = Math.max(1, window.innerHeight);
      // Cap backing store resolution aggressively so full-screen WebGL flows smoothly at 60 FPS with zero stutter on mobile & desktop
      dpr = Math.min(window.devicePixelRatio || 1, vw < 768 ? 0.9 : 1.15);
      width = Math.max(1, Math.round(vw * dpr));
      height = Math.max(1, Math.round(vh * dpr));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
        gl.viewport(0, 0, width, height);
      }
    };
    syncSize();

    let liveImpulses: LiquidImpulse[] = [];
    let targetScrollPhase = (window.scrollY || 0) * 0.0008;
    let smoothScrollPhase = targetScrollPhase;
    let raf = 0;
    const startT = performance.now() / 1000;
    let prevT = startT;
    const rippleData = new Float32Array(8 * 4);

    const drawFrame = (ms: number) => {
      const now = ms / 1000;
      const dt = Math.min(0.05, Math.max(0.004, now - prevT));
      prevT = now;

      smoothScrollPhase += (targetScrollPhase - smoothScrollPhase) * Math.min(1, dt * 8);

      const vw = Math.max(1, window.innerWidth);
      const vh = Math.max(1, window.innerHeight);
      const sx = width / vw;
      const sy = height / vh;

      rippleData.fill(0);
      let rCount = 0;
      for (let i = liveImpulses.length - 1; i >= 0 && rCount < 8; i--) {
        const imp = liveImpulses[i];
        const age = (ms - imp.bornAt) * 0.001;
        if (age >= 0 && age < 2.2) {
          rippleData[rCount * 4 + 0] = imp.x * sx;
          rippleData[rCount * 4 + 1] = (vh - imp.y) * sy;
          rippleData[rCount * 4 + 2] = age;
          rippleData[rCount * 4 + 3] = imp.strength;
          rCount++;
        }
      }

      if (uRes) gl.uniform2f(uRes, width, height);
      if (uTime) gl.uniform1f(uTime, reducedMotion ? 2.4 : now - startT);
      if (uDpr) gl.uniform1f(uDpr, dpr);
      if (uScroll) gl.uniform1f(uScroll, smoothScrollPhase);
      if (uRippleCount) gl.uniform1i(uRippleCount, rCount);
      if (uRipples) gl.uniform4fv(uRipples, rippleData);

      gl.drawArrays(gl.TRIANGLES, 0, isWebGL2 ? 3 : 6);
    };

    const render = (ms: number) => {
      if (document.hidden || reducedMotion) {
        raf = 0;
        return;
      }
      drawFrame(ms);
      raf = requestAnimationFrame(render);
    };

    const onVisibility = () => {
      if (!document.hidden && !reducedMotion && !raf) {
        prevT = performance.now() / 1000;
        raf = requestAnimationFrame(render);
      }
    };

    const onScroll = () => {
      targetScrollPhase = (window.scrollY || 0) * 0.0008;
    };

    let resizeTimer = 0;
    const onResize = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        syncSize();
        if (reducedMotion) drawFrame(performance.now());
      }, 150);
    };

    const unsub = liquidEngine.subscribeAmbient((imps) => {
      liveImpulses = imps;
    });

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });

    // Paint initial frame immediately; animate continuously unless reducedMotion
    drawFrame(performance.now());
    if (!reducedMotion && !document.hidden) {
      raf = requestAnimationFrame(render);
    }

    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.clearTimeout(resizeTimer);
      unsub();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      if (buf) gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
    };
  }, [reducedMotion, onStatus]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-gl-backend={backend}
      className="fixed inset-0 w-full h-full pointer-events-none z-0 opacity-100"
      style={{ willChange: "transform" }}
    />
  );
}

/**
 * Click/Tap-only Surface Ripple Trigger:
 * Emits tactile water-press ripples on pointerdown without tracking cursor hover or running RAF on mousemove.
 */
function useGlobalPressRipple(reducedMotion: boolean) {
  useEffect(() => {
    if (typeof window === "undefined" || reducedMotion) return;

    const SELECTOR =
      ".liquid-glass, .liquid-glass-card, .liquid-glass-btn, .liquid-glass-input, .glass-panel, .glass-card, .panel-card, .section-card, .metric-card, .server-card, .dialog-card, .action-button, .mk-card, .mk-panel, .mk-command-card, .mk-faq-item, .mk-link-card";

    const onPointerDown = (e: PointerEvent) => {
      const target = (e.target as HTMLElement | null)?.closest?.(SELECTOR) as HTMLElement | null;
      if (!target) return;
      const rect = target.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const rx = ((e.clientX - rect.left) / rect.width) * 100;
      const ry = ((e.clientY - rect.top) / rect.height) * 100;
      target.style.setProperty("--lg-ripple-x", `${rx.toFixed(1)}%`);
      target.style.setProperty("--lg-ripple-y", `${ry.toFixed(1)}%`);
      target.classList.remove("lg-rippling");
      requestAnimationFrame(() => {
        target.classList.add("lg-rippling");
      });
    };

    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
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

  useGlobalPressRipple(reducedMotion);

  const emitImpulse = React.useCallback(
    (opts: { x: number; y: number; vx?: number; vy?: number; strength?: number; radius?: number }) => {
      liquidEngine.emitImpulse(opts);
    },
    []
  );

  return (
    <LiquidContext.Provider value={{ reducedMotion, webglActive, emitImpulse }}>
      <div
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none z-0 bg-[#04060d]"
      />
      <LiquidAmbientCanvas reducedMotion={reducedMotion} onStatus={setWebglActive} />
      <div className="relative z-10 min-h-screen flex flex-col">
        {children}
        <LiquidFloatingDock />
      </div>
    </LiquidContext.Provider>
  );
}
