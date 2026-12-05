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
 * WebGL2 (#version 300 es) StarKnightt-Foundation Ambient Studio Shader:
 * - Zero-VBO fullscreen triangle from gl_VertexID
 * - Mipmapped offscreen architectural studio texture refraction
 * - Cursor-following spring-lagged optical dome with squash/stretch & rim wobble
 * - Traveling Gaussian wave-packet click/touch ripples
 * - Chromatic RGB micro-dispersion + delicate grazing Fresnel rim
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
uniform float uTime;
uniform float uDpr;
uniform vec4  uLens;        // xy: center (device px, bottom-left), z: radius, w: visOpacity (0..1)
uniform vec4  uMotion;      // xy: velocity dir, z: stretch, w: wobble amp
uniform int   uRippleCount;
uniform vec4  uRipples[8];  // xy: origin (device px), z: age s, w: amplitude

out vec4 outColor;

vec2 rippleOffset(vec2 frag) {
  vec2 off = vec2(0.0);
  for (int i = 0; i < 8; i++) {
    if (i >= uRippleCount) break;
    vec4 rp = uRipples[i];
    vec2 d = frag - rp.xy;
    float dist = max(length(d), 1.0);
    float front = rp.z * 520.0 * uDpr;
    float x = (dist - front) / (92.0 * uDpr);
    float wave = sin(x * 6.2831853) * exp(-x * x * 3.0);
    float atten = exp(-rp.z * 2.3) * exp(-dist / (880.0 * uDpr));
    off += (d / dist) * wave * atten * rp.w * 11.0 * uDpr;
  }
  return off;
}

vec3 sampleEnv(vec2 frag, vec2 roff) {
  vec2 uv = clamp((frag + roff) / max(uRes, vec2(1.0)), 0.0, 1.0);
  return texture(uTex, uv).rgb;
}

void main() {
  vec2 frag = gl_FragCoord.xy;
  vec2 roff = rippleOffset(frag);
  vec3 col = sampleEnv(frag, roff);

  float vis = uLens.w;
  if (vis > 0.01) {
    vec2 lensC = uLens.xy;
    float R = uLens.z;
    vec2 q = frag - lensC;
    vec2 dir = uMotion.xy;
    float stretch = uMotion.z;
    if (stretch > 0.001) {
      vec2 tangent = vec2(dir.y, -dir.x);
      float a = dot(q, dir) / (1.0 + stretch);
      float b = dot(q, tangent) * (1.0 + stretch * 0.48);
      q = dir * a + tangent * b;
    }

    float ang = atan(q.y, q.x);
    float wob = uMotion.w * (
        0.028 * sin(ang * 3.0 + uTime * 2.1)
      + 0.020 * sin(ang * 5.0 - uTime * 3.3)
      + 0.012 * sin(ang * 7.0 + uTime * 4.7)
    );

    float r = length(q);
    float Rw = max(1.0, R * (1.0 + wob));
    float d = r - Rw;
    float aa = 1.6 * uDpr;
    float inside = smoothstep(aa, -aa, d);

    if (inside > 0.0) {
      float r01 = clamp(r / Rw, 0.0, 1.0);
      float h = sqrt(max(1.0 - r01 * r01, 0.0));
      vec3 N = normalize(vec3(q / Rw, max(h * 1.15, 0.2)));

      // Subtle magnification toward crown + StarKnightt edge refraction & RGB dispersion
      vec2 mfrag = lensC + (frag - lensC) / 1.08;
      float bend = 1.0 - h;
      vec2 refr = -N.xy * bend * 0.52 * R * 0.85;
      float ca = 0.14 * 0.55;

      vec3 glass;
      glass.r = sampleEnv(mfrag + refr * (1.0 + ca), roff).r;
      glass.g = sampleEnv(mfrag + refr, roff).g;
      glass.b = sampleEnv(mfrag + refr * (1.0 - ca), roff).b;

      // Delicate optical edge rim so cursor droplet reads cleanly over dark obsidian
      vec3 L = normalize(vec3(-0.35, 0.55, 0.75));
      vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
      float ndh = max(dot(N, H), 0.0);
      float spec = pow(ndh, 88.0) * 0.14 + pow(ndh, 18.0) * 0.025;
      float fres = pow(1.0 - max(N.z, 0.0), 3.0);
      float rim = smoothstep(aa * 2.2, 0.0, abs(d)) * 0.065;

      glass += vec3(0.55, 0.72, 1.0) * fres * 0.075 + vec3(spec + rim);
      col = mix(col, glass, inside * vis);
    }
  }

  outColor = vec4(col, 1.0);
}
`;

/** Clean WebGL1 fallback matching calm studio contours if WebGL2 is unavailable */
const VERTEX_SHADER_GL1 = `
  attribute vec2 a_pos;
  varying vec2 v_uv;
  void main() {
    v_uv = a_pos * 0.5 + 0.5;
    gl_Position = vec4(a_pos, 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER_GL1 = `
  precision highp float;
  varying vec2 v_uv;
  uniform sampler2D u_tex;
  uniform vec2 u_res;
  uniform float u_dpr;
  uniform vec4 u_lens;
  uniform vec4 u_ripples[8];
  uniform int u_rippleCount;

  void main() {
    vec2 frag = gl_FragCoord.xy;
    vec2 off = vec2(0.0);
    for (int i = 0; i < 8; i++) {
      if (i >= u_rippleCount) break;
      vec4 rp = u_ripples[i];
      vec2 d = frag - rp.xy;
      float dist = max(length(d), 1.0);
      float front = rp.z * 520.0 * u_dpr;
      float x = (dist - front) / (92.0 * u_dpr);
      float wave = sin(x * 6.2831853) * exp(-x * x * 3.0);
      float atten = exp(-rp.z * 2.3) * exp(-dist / (880.0 * u_dpr));
      off += (d / dist) * wave * atten * rp.w * 11.0 * u_dpr;
    }
    vec2 uv = clamp((frag + off) / max(u_res, vec2(1.0)), 0.0, 1.0);
    vec3 col = texture2D(u_tex, uv).rgb;

    float vis = u_lens.w;
    if (vis > 0.01) {
      vec2 q = frag - u_lens.xy;
      float R = max(1.0, u_lens.z);
      float r = length(q);
      if (r < R) {
        float h = sqrt(max(1.0 - (r / R) * (r / R), 0.0));
        vec2 mfrag = u_lens.xy + q / 1.07;
        vec2 refr = -(q / R) * (1.0 - h) * 0.42 * R;
        vec3 glass = texture2D(u_tex, clamp((mfrag + refr + off) / max(u_res, vec2(1.0)), 0.0, 1.0)).rgb;
        float fres = pow(1.0 - h, 3.0);
        glass += vec3(0.55, 0.72, 1.0) * fres * 0.07;
        col = mix(col, glass, vis * 0.85);
      }
    }
    gl_FragColor = vec4(col, 1.0);
  }
`;

function paintEnvironmentCanvas(target: HTMLCanvasElement, w: number, h: number, dpr: number) {
  target.width = Math.max(1, Math.round(w * dpr));
  target.height = Math.max(1, Math.round(h * dpr));
  const ctx = target.getContext("2d");
  if (!ctx) return;

  ctx.scale(dpr, dpr);

  // Restraint: deep calm obsidian canvas (#04050b) with a whisper overhead slate zenith
  ctx.fillStyle = "#04050b";
  ctx.fillRect(0, 0, w, h);

  const zenith = ctx.createRadialGradient(w * 0.5, h * 0.04, 0, w * 0.5, h * 0.04, Math.max(w, h) * 0.72);
  zenith.addColorStop(0, "rgba(42, 56, 108, 0.14)");
  zenith.addColorStop(0.55, "rgba(18, 25, 52, 0.05)");
  zenith.addColorStop(1, "rgba(4, 5, 11, 0)");
  ctx.fillStyle = zenith;
  ctx.fillRect(0, 0, w, h);

  // Subtle architectural drafting lines: quiet at rest, reveals clean optical lens bending on hover/click
  const step = w < 640 ? 48 : 64;
  ctx.strokeStyle = "rgba(148, 163, 184, 0.042)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = step * 0.5; x < w; x += step) {
    ctx.moveTo(Math.round(x) + 0.5, 0);
    ctx.lineTo(Math.round(x) + 0.5, h);
  }
  for (let y = step * 0.5; y < h; y += step) {
    ctx.moveTo(0, Math.round(y) + 0.5);
    ctx.lineTo(w, Math.round(y) + 0.5);
  }
  ctx.stroke();

  // Micro cross-ticks at alternate intersections
  ctx.strokeStyle = "rgba(165, 180, 252, 0.085)";
  ctx.beginPath();
  for (let x = step * 0.5; x < w; x += step * 2) {
    for (let y = step * 0.5; y < h; y += step * 2) {
      const rx = Math.round(x) + 0.5;
      const ry = Math.round(y) + 0.5;
      ctx.moveTo(rx - 3, ry);
      ctx.lineTo(rx + 3, ry);
      ctx.moveTo(rx, ry - 3);
      ctx.lineTo(rx, ry + 3);
    }
  }
  ctx.stroke();
}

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
    if (!canvas || reducedMotion) {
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

    const envCanvas = document.createElement("canvas");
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
    const uTime = isWebGL2 ? loc("uTime") : null;
    const uDpr = isWebGL2 ? loc("uDpr") : loc("u_dpr");
    const uLens = isWebGL2 ? loc("uLens") : loc("u_lens");
    const uMotion = isWebGL2 ? loc("uMotion") : null;
    const uRippleCount = isWebGL2 ? loc("uRippleCount") : loc("u_rippleCount");
    const uRipples = isWebGL2 ? loc("uRipples[0]") : loc("u_ripples[0]");
    if (uTex) gl.uniform1i(uTex, 0);

    let dpr = 1;
    let width = 1;
    let height = 1;

    const uploadEnv = () => {
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, envCanvas);
      gl.generateMipmap(gl.TEXTURE_2D);
    };

    const syncSize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 1.35);
      const vw = Math.max(1, window.innerWidth);
      const vh = Math.max(1, window.innerHeight);
      width = Math.max(1, Math.round(vw * dpr));
      height = Math.max(1, Math.round(vh * dpr));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
        gl.viewport(0, 0, width, height);
      }
      paintEnvironmentCanvas(envCanvas, vw, vh, dpr);
      uploadEnv();
    };
    syncSize();

    let liveImpulses: LiquidImpulse[] = [];
    let pointerSnapshot = { x: window.innerWidth * 0.5, y: window.innerHeight * 0.35, vx: 0, vy: 0, active: false };

    let px = width * 0.5;
    let py = height * 0.65;
    let vx = 0;
    let vy = 0;
    let dirX = 0;
    let dirY = 1;
    let stretch = 0;
    let wobble = 0;
    let wobbleVel = 0;
    let visOpacity = 0;

    let raf = 0;
    let wakeUntil = performance.now() + 900;
    let prev = performance.now() / 1000;
    const startT = prev;
    const rippleData = new Float32Array(8 * 4);

    const wake = (ms = 1400) => {
      const next = performance.now() + ms;
      if (next > wakeUntil) wakeUntil = next;
      if (!raf) {
        prev = performance.now() / 1000;
        raf = requestAnimationFrame(render);
      }
    };

    const unsub = liquidEngine.subscribeAmbient((imps, ptr) => {
      liveImpulses = imps;
      pointerSnapshot = ptr;
      wake(1400);
    });

    const onScrollOrMove = () => wake(1200);
    let resizeTimer = 0;
    const onResize = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        syncSize();
        wake(400);
      }, 150);
    };

    window.addEventListener("pointermove", onScrollOrMove, { passive: true });
    window.addEventListener("pointerdown", onScrollOrMove, { passive: true });
    window.addEventListener("scroll", onScrollOrMove, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });

    function render() {
      if (document.hidden) {
        raf = 0;
        return;
      }

      const ms = performance.now();
      const now = ms / 1000;
      const dt = Math.min(Math.max(now - prev, 0.001), 0.05);
      prev = now;

      const vw = Math.max(1, window.innerWidth);
      const vh = Math.max(1, window.innerHeight);
      const sx = width / vw;
      const sy = height / vh;

      const tx = pointerSnapshot.active ? pointerSnapshot.x * sx : width * 0.5;
      const ty = pointerSnapshot.active ? (vh - pointerSnapshot.y) * sy : height * 0.65;

      // StarKnightt-derived semi-implicit spring follower + viscous damping
      vx += (tx - px) * 115 * dt;
      vy += (ty - py) * 115 * dt;
      const damp = Math.exp(-14 * dt);
      vx *= damp;
      vy *= damp;
      px += vx * dt;
      py += vy * dt;

      const speed = Math.hypot(vx, vy);
      if (speed > 1) {
        dirX = vx / speed;
        dirY = vy / speed;
      }
      const stretchTarget = Math.min(speed / 4400, 0.36);
      stretch += (stretchTarget - stretch) * (1 - Math.exp(-12 * dt));

      const wobTarget = Math.min(speed / 2300, 0.85);
      wobbleVel += (wobTarget - wobble) * 38 * dt;
      wobbleVel *= Math.exp(-4.4 * dt);
      wobble = Math.max(0, Math.min(wobble + wobbleVel * dt, 1.0));

      const visTarget = pointerSnapshot.active ? 0.92 : 0;
      visOpacity += (visTarget - visOpacity) * Math.min(1, 9 * dt);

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

      if (uRes) gl!.uniform2f(uRes, width, height);
      if (uTime) gl!.uniform1f(uTime, now - startT);
      if (uDpr) gl!.uniform1f(uDpr, dpr);
      const lensCssR = vw < 640 ? 68 : 108;
      if (uLens) gl!.uniform4f(uLens, px, py, lensCssR * dpr, visOpacity);
      if (uMotion) gl!.uniform4f(uMotion, dirX, dirY, stretch, wobble);
      if (uRippleCount) gl!.uniform1i(uRippleCount, rCount);
      if (uRipples) gl!.uniform4fv(uRipples, rippleData);

      gl!.drawArrays(gl!.TRIANGLES, 0, isWebGL2 ? 3 : 6);

      const activeEnergy =
        rCount > 0 ||
        speed > 1.2 ||
        wobble > 0.015 ||
        Math.abs(visTarget - visOpacity) > 0.01 ||
        ms < wakeUntil;

      if (activeEnergy) {
        raf = requestAnimationFrame(render);
      } else {
        raf = 0;
      }
    }

    raf = requestAnimationFrame(render);

    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.clearTimeout(resizeTimer);
      unsub();
      window.removeEventListener("pointermove", onScrollOrMove);
      window.removeEventListener("pointerdown", onScrollOrMove);
      window.removeEventListener("scroll", onScrollOrMove);
      window.removeEventListener("resize", onResize);
      gl.deleteTexture(tex);
      if (buf) gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
    };
  }, [reducedMotion, onStatus]);

  if (reducedMotion) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-gl-backend={backend}
      className="fixed inset-0 w-full h-full pointer-events-none z-0 opacity-95"
      style={{ willChange: "transform" }}
    />
  );
}

/**
 * Delegated Surface Illuminator:
 * Feeds cursor coordinates, light incidence angle & press ripples into ANY element using
 * `.liquid-glass`, `.liquid-glass-card`, `.liquid-glass-btn`, `.glass-panel`, or `.glass-card`
 * across every route without per-card overhead.
 */
function useGlobalGlassSurfaceIlluminator(reducedMotion: boolean) {
  useEffect(() => {
    if (typeof window === "undefined" || reducedMotion) return;

    const SELECTOR =
      ".liquid-glass, .liquid-glass-card, .liquid-glass-btn, .liquid-glass-input, .glass-panel, .glass-card, .sidebar .nav-item, .panel-card, .section-card, .metric-card, .server-card, .dialog-card, .action-button, .nav-item, .mk-card, .mk-panel, .mk-command-card, .mk-faq-item, .mk-link-card, .mk-action-primary, .mk-action-secondary";

    let activeEl: HTMLElement | null = null;
    let rafPending = false;
    let lastClientX = 0;
    let lastClientY = 0;

    const updateTarget = () => {
      rafPending = false;
      if (!activeEl || !activeEl.isConnected) return;
      const rect = activeEl.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const lx = ((lastClientX - rect.left) / rect.width) * 100;
      const ly = ((lastClientY - rect.top) / rect.height) * 100;
      const dx = lastClientX - (rect.left + rect.width * 0.5);
      const dy = lastClientY - (rect.top + rect.height * 0.5);
      const angle = (Math.atan2(dy, dx) * 180) / Math.PI + 90;

      activeEl.style.setProperty("--lg-lx", `${Math.max(-25, Math.min(125, lx)).toFixed(1)}%`);
      activeEl.style.setProperty("--lg-ly", `${Math.max(-25, Math.min(125, ly)).toFixed(1)}%`);
      activeEl.style.setProperty("--lg-angle", `${angle.toFixed(1)}deg`);
      activeEl.style.setProperty("--lg-glow", "1");
    };

    const onPointerMove = (e: PointerEvent) => {
      const target = (e.target as HTMLElement | null)?.closest?.(SELECTOR) as HTMLElement | null;
      if (activeEl && activeEl !== target) {
        activeEl.style.setProperty("--lg-glow", "0");
      }
      activeEl = target;
      if (!activeEl) return;

      lastClientX = e.clientX;
      lastClientY = e.clientY;
      if (!rafPending) {
        rafPending = true;
        requestAnimationFrame(updateTarget);
      }
    };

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

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });

    return () => {
      window.removeEventListener("pointermove", onPointerMove);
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

  useGlobalGlassSurfaceIlluminator(reducedMotion);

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
        className="fixed inset-0 pointer-events-none z-0 bg-[#04050b]"
        style={{
          backgroundImage:
            "radial-gradient(ellipse 64% 42% at 50% 0%, rgba(72, 88, 160, 0.07), transparent 72%)",
        }}
      />
      <LiquidAmbientCanvas reducedMotion={reducedMotion} onStatus={setWebglActive} />
      <div className="relative z-10 min-h-screen flex flex-col">
        {children}
        <LiquidFloatingDock />
      </div>
    </LiquidContext.Provider>
  );
}
