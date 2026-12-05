"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Shield, Radio, MessageSquare, Headphones } from "lucide-react";
import { liquidEngine } from "@/lib/liquid-physics";
import { useLiquid } from "@/components/liquid/LiquidProvider";

interface DropletNode {
  id: string;
  label: string;
  sub: string;
  href: string;
  rgb: [number, number, number];
  icon: "ticket" | "voice" | "radio" | "security";
  x: number;
  y: number;
  vx: number;
  vy: number;
  sx: number;
  sy: number;
  rot: number;
  dragging: boolean;
  dragDist: number;
  lastHitAt: number;
}

interface StageRipple {
  x: number;
  y: number;
  bornAt: number;
  strength: number;
}

const NODE_DEFS = [
  {
    id: "ticket",
    label: "Ticket",
    sub: "Threads",
    href: "/dashboard/tickets",
    rgb: [0.36, 0.45, 0.94] as [number, number, number],
    icon: "ticket" as const,
  },
  {
    id: "voice",
    label: "Voice",
    sub: "Dynamic",
    href: "/dashboard/voice",
    rgb: [0.22, 0.71, 0.86] as [number, number, number],
    icon: "voice" as const,
  },
  {
    id: "radio",
    label: "Radio",
    sub: "Audia AI",
    href: "/dashboard/radio",
    rgb: [0.56, 0.42, 0.94] as [number, number, number],
    icon: "radio" as const,
  },
  {
    id: "security",
    label: "Shield",
    sub: "Defense",
    href: "/dashboard/security",
    rgb: [0.20, 0.76, 0.58] as [number, number, number],
    icon: "security" as const,
  },
];

/**
 * Raw WebGL2 (#version 300 es) vertex shader using fullscreen triangle gl_VertexID
 * (preserving StarKnightt/liquid-glass zero-VBO fullscreen pass convention).
 */
const SDF_VERT_GL2 = `#version 300 es
out vec2 v_uv;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  v_uv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}
`;

const SDF_VERT = `
  attribute vec2 a_pos;
  varying vec2 v_uv;
  void main() {
    v_uv = a_pos * 0.5 + 0.5;
    gl_Position = vec4(a_pos, 0.0, 1.0);
  }
`;

/**
 * WebGL2 (#version 300 es) Real-Time Signed Distance Field Optical Liquid Shader
 * Combines StarKnightt/liquid-glass single-pass optics (angular harmonic rim wobble,
 * traveling Gaussian wave packets, chromatic RGB refraction, Fresnel & Blinn-Phong)
 * with multi-capsule polynomial sminCubic metaball coalescence and velocity wake.
 */
const SDF_FRAG_GL2 = `#version 300 es
  precision highp float;
  in vec2 v_uv;
  out vec4 outColor;

  uniform sampler2D u_tex;
  uniform vec2 u_res;
  uniform float u_dpr;
  uniform float u_time;
  uniform vec4 u_centers[4];
  uniform vec4 u_kinematics[4];
  uniform vec3 u_tints[4];
  uniform vec4 u_probe;
  uniform vec4 u_ripples[6];

  float sminCubic(float a, float b, float k) {
    float h = max(k - abs(a - b), 0.0) / max(k, 0.0001);
    return min(a, b) - h * h * h * k * (1.0 / 6.0);
  }

  float sdCapsuleNode(vec2 p, vec2 center, vec2 halfSize, vec4 kin) {
    vec2 d = p - center;
    float speed = length(kin.xy);
    if (speed > 2.0) {
      vec2 vDir = kin.xy / speed;
      float along = dot(d, vDir);
      float trailMask = smoothstep(halfSize.x * 0.55, -halfSize.x * 1.15, along);
      d -= vDir * trailMask * min(15.0 * u_dpr, speed * u_dpr * 0.016);
    }

    // Harmonic rim oscillation driven by motion velocity (StarKnightt wave modes)
    float motionAmp = clamp(speed / 1200.0, 0.0, 0.45);
    if (motionAmp > 0.01) {
      float ang = atan(d.y, d.x);
      float wob = motionAmp * (
          0.022 * sin(ang * 3.0 + u_time * 2.1)
        + 0.015 * sin(ang * 5.0 - u_time * 3.3)
        + 0.009 * sin(ang * 7.0 + u_time * 4.7)
      );
      d *= 1.0 - wob;
    }

    d.x /= max(0.75, kin.z);
    d.y /= max(0.75, kin.w);

    float cr = min(halfSize.x, halfSize.y) * 0.88;
    vec2 b = max(vec2(2.0), halfSize - vec2(cr));
    vec2 q = abs(d) - b;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - cr;
  }

  void evalField(vec2 p, out float field, out vec3 blendTint, out float hitGlow) {
    float k = 22.0 * u_dpr;
    float d0 = sdCapsuleNode(p, u_centers[0].xy, u_centers[0].zw, u_kinematics[0]);
    float d1 = sdCapsuleNode(p, u_centers[1].xy, u_centers[1].zw, u_kinematics[1]);
    float d2 = sdCapsuleNode(p, u_centers[2].xy, u_centers[2].zw, u_kinematics[2]);
    float d3 = sdCapsuleNode(p, u_centers[3].xy, u_centers[3].zw, u_kinematics[3]);

    field = sminCubic(sminCubic(sminCubic(d0, d1, k), d2, k), d3, k);

    if (u_probe.z > 0.02) {
      float probeR = (8.0 + u_probe.w * 8.0) * u_dpr;
      float dp = length(p - u_probe.xy) - probeR;
      float bridged = sminCubic(field, dp + 9.0 * u_dpr, 18.0 * u_dpr);
      field = mix(field, min(field, bridged), u_probe.z * 0.48);
    }

    float w0 = exp(-max(0.0, d0) / (18.0 * u_dpr)) + 0.001;
    float w1 = exp(-max(0.0, d1) / (18.0 * u_dpr)) + 0.001;
    float w2 = exp(-max(0.0, d2) / (18.0 * u_dpr)) + 0.001;
    float w3 = exp(-max(0.0, d3) / (18.0 * u_dpr)) + 0.001;
    blendTint = (u_tints[0] * w0 + u_tints[1] * w1 + u_tints[2] * w2 + u_tints[3] * w3) / (w0 + w1 + w2 + w3);

    float minD = min(min(d0, d1), min(d2, d3));
    hitGlow = clamp((minD - field) / (12.0 * u_dpr), 0.0, 1.0);
  }

  float evalHeight(vec2 p) {
    float f;
    vec3 unusedTint;
    float unusedGlow;
    evalField(p, f, unusedTint, unusedGlow);

    float depth = max(0.0, -f) / u_dpr;
    float dome = pow(smoothstep(0.0, 26.0, depth), 0.56) * 14.0;

    // Traveling Gaussian wave-packet ripples derived from StarKnightt/liquid-glass
    float wave = 0.0;
    float inside = smoothstep(2.0, -3.0, f / u_dpr);
    for (int i = 0; i < 6; i++) {
      float age = u_ripples[i].z;
      float strength = u_ripples[i].w;
      if (age >= 0.0 && age < 1.3 && strength > 0.01) {
        float dist = length(p - u_ripples[i].xy) / u_dpr;
        float front = age * 210.0;
        float x = (dist - front) / 28.0;
        float env = exp(-x * x * 1.4) * exp(-age * 2.4) * strength;
        wave += cos(x * 6.2831853) * env * 3.2;
      }
    }
    return dome + wave * inside;
  }

  vec3 sampleOpticalRefraction(vec2 px, vec2 refrOffset) {
    // Map top-left DOM/px coordinates to UNPACK_FLIP_Y_WEBGL=true texture UV
    vec2 p = px + refrOffset;
    vec2 uv = clamp(vec2(p.x / max(1.0, u_res.x), 1.0 - p.y / max(1.0, u_res.y)), 0.0, 1.0);
    return texture(u_tex, uv).rgb;
  }

  void main() {
    vec2 px = vec2(v_uv.x * u_res.x, (1.0 - v_uv.y) * u_res.y);

    float field;
    vec3 tint;
    float neckTension;
    evalField(px, field, tint, neckTension);

    float aa = 1.45 * u_dpr;
    if (field > aa * 2.0) {
      discard;
    }

    float eps = 1.65 * u_dpr;
    float hR = evalHeight(px + vec2(eps, 0.0));
    float hL = evalHeight(px - vec2(eps, 0.0));
    float hD = evalHeight(px + vec2(0.0, eps));
    float hU = evalHeight(px - vec2(0.0, eps));

    float dhdx = (hR - hL) / (2.0 * (eps / u_dpr));
    float dhdy = (hD - hU) / (2.0 * (eps / u_dpr));
    vec3 N = normalize(vec3(-dhdx * 0.72, -dhdy * 0.72, 1.0));
    vec3 V = vec3(0.0, 0.0, 1.0);

    vec2 lightShift = u_probe.z > 0.01 ? ((u_probe.xy / u_res) - 0.5) * vec2(0.75, 0.5) : vec2(0.0);
    vec3 L = normalize(vec3(-0.28 + lightShift.x, -0.58 + lightShift.y, 0.78));
    vec3 H = normalize(L + V);

    float cosTheta = clamp(dot(N, V), 0.0, 1.0);
    float fresnel = 0.032 + 0.968 * pow(1.0 - cosTheta, 4.1);

    vec2 refrVec = N.xy * (26.0 * u_dpr);
    float refrR = sampleOpticalRefraction(px, refrVec * 0.88).r;
    float refrG = sampleOpticalRefraction(px, refrVec * 1.00).g;
    float refrB = sampleOpticalRefraction(px, refrVec * 1.14).b;
    vec3 refracted = vec3(refrR, refrG, refrB);

    vec3 dispersionRim = vec3(0.65, 0.82, 1.0) * smoothstep(0.28, 0.92, fresnel) * 0.20;
    dispersionRim += vec3(tint.r * 0.25, tint.g * 0.25, tint.b * 0.4) * neckTension * 0.24;

    float specMain = pow(max(dot(N, H), 0.0), 96.0);
    float specBroad = pow(max(dot(N, H), 0.0), 18.0);

    vec3 bodyCol = refracted * mix(vec3(0.92), vec3(0.72) + tint * 0.45, 0.28);
    bodyCol += vec3(0.84, 0.90, 1.0) * fresnel * 0.34;
    bodyCol += dispersionRim;
    bodyCol += vec3(1.0) * (specMain * 0.56 + specBroad * 0.08);

    float bodyAlpha = clamp(0.14 + fresnel * 0.62 + specMain * 0.4 + neckTension * 0.16, 0.0, 0.94);
    float edgeMask = smoothstep(aa, -aa * 0.5, field);

    outColor = vec4(bodyCol * edgeMask, bodyAlpha * edgeMask);
  }
`;

/**
 * Real-Time Signed Distance Field Optical Liquid Shader
 * - Polynomial smin() smooth-union for genuine surface-tension neck coalescence
 * - Velocity-aligned domain wake & trailing edge stretch
 * - Central-difference 3D liquid dome + radial contact wave normals
 * - Three-wavelength chromatic refraction (RGB IOR dispersion) & Schlick Fresnel
 * - Zero derivative extension dependencies; smooth retina anti-aliased boundary
 */
const SDF_FRAG = `
  precision highp float;
  varying vec2 v_uv;

  uniform vec2 u_res;
  uniform float u_dpr;
  uniform float u_time;
  uniform vec4 u_centers[4];   // xy = center px (top-left origin), z = halfW px, w = halfH px
  uniform vec4 u_kinematics[4]; // xy = velocity px/s, z = sx, w = sy
  uniform vec3 u_tints[4];
  uniform vec4 u_probe;        // xy = pointer px (stage space), z = active (0..1), w = press (0..1)
  uniform vec4 u_ripples[6];   // xy = ripple px, z = age sec, w = strength

  float sminCubic(float a, float b, float k) {
    float h = max(k - abs(a - b), 0.0) / max(k, 0.0001);
    return min(a, b) - h * h * h * k * (1.0 / 6.0);
  }

  float sdCapsuleNode(vec2 p, vec2 center, vec2 halfSize, vec4 kin) {
    vec2 d = p - center;

    // Velocity-coupled fluid trailing shear: stretches trailing meniscus cleanly behind motion
    float speed = length(kin.xy);
    if (speed > 2.0) {
      vec2 vDir = kin.xy / speed;
      float along = dot(d, vDir);
      float trailMask = smoothstep(halfSize.x * 0.55, -halfSize.x * 1.15, along);
      d -= vDir * trailMask * min(15.0 * u_dpr, speed * u_dpr * 0.016);
    }

    // Anisotropic volume-conserving squash & stretch
    d.x /= max(0.75, kin.z);
    d.y /= max(0.75, kin.w);

    float cr = min(halfSize.x, halfSize.y) * 0.88;
    vec2 b = max(vec2(2.0), halfSize - vec2(cr));
    vec2 q = abs(d) - b;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - cr;
  }

  // Evaluate combined SDF of all 4 physical capsules + subtle cursor surface-tension probe
  void evalField(vec2 p, out float field, out vec3 blendTint, out float hitGlow) {
    float k = 22.0 * u_dpr;
    float d0 = sdCapsuleNode(p, u_centers[0].xy, u_centers[0].zw, u_kinematics[0]);
    float d1 = sdCapsuleNode(p, u_centers[1].xy, u_centers[1].zw, u_kinematics[1]);
    float d2 = sdCapsuleNode(p, u_centers[2].xy, u_centers[2].zw, u_kinematics[2]);
    float d3 = sdCapsuleNode(p, u_centers[3].xy, u_centers[3].zw, u_kinematics[3]);

    field = d0;
    field = sminCubic(field, d1, k);
    field = sminCubic(field, d2, k);
    field = sminCubic(field, d3, k);

    // Cursor / touch proximity meniscus attraction (when pointer glides near a glass boundary)
    if (u_probe.z > 0.02) {
      float probeR = (8.0 + u_probe.w * 8.0) * u_dpr;
      float dp = length(p - u_probe.xy) - probeR;
      // Blend weakly unless pointer is directly touching/pulling the glass boundary
      float bridged = sminCubic(field, dp + 9.0 * u_dpr, 18.0 * u_dpr);
      field = mix(field, min(field, bridged), u_probe.z * 0.48);
    }

    // Smooth optical color weighting across touching nodes
    float w0 = exp(-max(0.0, d0) / (18.0 * u_dpr)) + 0.001;
    float w1 = exp(-max(0.0, d1) / (18.0 * u_dpr)) + 0.001;
    float w2 = exp(-max(0.0, d2) / (18.0 * u_dpr)) + 0.001;
    float w3 = exp(-max(0.0, d3) / (18.0 * u_dpr)) + 0.001;
    float wSum = w0 + w1 + w2 + w3;
    blendTint = (u_tints[0] * w0 + u_tints[1] * w1 + u_tints[2] * w2 + u_tints[3] * w3) / wSum;

    // Surface curvature pressure highlight inside coalesced meniscus necks
    float minD = min(min(d0, d1), min(d2, d3));
    hitGlow = clamp((minD - field) / (12.0 * u_dpr), 0.0, 1.0);
  }

  float evalHeight(vec2 p) {
    float f;
    vec3 unusedTint;
    float unusedGlow;
    evalField(p, f, unusedTint, unusedGlow);

    float depth = max(0.0, -f) / u_dpr;
    // Domed fluid meniscus profile: crisp curved bevel at edge transitioning smoothly to optical crown
    float dome = pow(smoothstep(0.0, 26.0, depth), 0.56) * 14.0;

    // Radial sinusoidal wave displacement propagating across liquid surface
    float wave = 0.0;
    float inside = smoothstep(2.0, -3.0, f / u_dpr);
    for (int i = 0; i < 6; i++) {
      float age = u_ripples[i].z;
      float strength = u_ripples[i].w;
      if (age >= 0.0 && age < 1.3 && strength > 0.01) {
        float dist = length(p - u_ripples[i].xy) / u_dpr;
        float ring = age * 195.0;
        float dr = dist - ring;
        float env = exp(-dr * dr * 0.0024) * exp(-age * 2.55) * strength;
        wave += cos(dr * 0.28) * env * 3.1;
      }
    }

    return dome + wave * inside;
  }

  // Architectural optical background contours refracted through crystal curved glass
  vec3 sampleOpticalRefraction(vec2 px, vec2 refrOffset) {
    vec2 rp = (px + refrOffset) / u_res;
    float band1 = pow(1.0 - abs(fract(rp.x * 2.6 + rp.y * 0.8 + u_time * 0.03) * 2.0 - 1.0), 5.0);
    float band2 = pow(1.0 - abs(fract(rp.y * 3.2 - rp.x * 0.6 - u_time * 0.02) * 2.0 - 1.0), 6.0);
    vec3 sky = vec3(0.025, 0.034, 0.068) + vec3(0.06, 0.09, 0.17) * smoothstep(1.0, 0.0, rp.y);
    sky += vec3(0.28, 0.36, 0.64) * band1 * 0.10;
    sky += vec3(0.18, 0.42, 0.62) * band2 * 0.07;
    return sky;
  }

  void main() {
    // Screen pixel coordinate with top-left origin matching DOM getBoundingClientRect
    vec2 px = vec2(v_uv.x * u_res.x, (1.0 - v_uv.y) * u_res.y);

    float field;
    vec3 tint;
    float neckTension;
    evalField(px, field, tint, neckTension);

    // Quick reject outside SDF margin
    float aa = 1.45 * u_dpr;
    if (field > aa * 2.0) {
      discard;
    }

    // Smooth central-difference 3D meniscus surface normal
    float eps = 1.65 * u_dpr;
    float hR = evalHeight(px + vec2(eps, 0.0));
    float hL = evalHeight(px - vec2(eps, 0.0));
    float hD = evalHeight(px + vec2(0.0, eps));
    float hU = evalHeight(px - vec2(0.0, eps));

    float dhdx = (hR - hL) / (2.0 * (eps / u_dpr));
    float dhdy = (hD - hU) / (2.0 * (eps / u_dpr));
    vec3 N = normalize(vec3(-dhdx * 0.72, -dhdy * 0.72, 1.0));
    vec3 V = vec3(0.0, 0.0, 1.0);

    // Dynamic light source tracking overhead studio light + subtle pointer influence
    vec2 lightShift = u_probe.z > 0.01 ? ((u_probe.xy / u_res) - 0.5) * vec2(0.75, 0.5) : vec2(0.0);
    vec3 L = normalize(vec3(-0.28 + lightShift.x, -0.58 + lightShift.y, 0.78));
    vec3 H = normalize(L + V);

    // Schlick Fresnel grazing reflectance
    float cosTheta = clamp(dot(N, V), 0.0, 1.0);
    float fresnel = 0.032 + 0.968 * pow(1.0 - cosTheta, 4.1);

    // Three-wavelength optical dispersion via curved liquid normal refraction
    vec2 refrVec = N.xy * (26.0 * u_dpr);
    float refrR = sampleOpticalRefraction(px, refrVec * 0.88).r;
    float refrG = sampleOpticalRefraction(px, refrVec * 1.00).g;
    float refrB = sampleOpticalRefraction(px, refrVec * 1.14).b;
    vec3 refracted = vec3(refrR, refrG, refrB);

    // Chromatic rim dispersion right on high-curvature edges
    vec3 dispersionRim = vec3(0.65, 0.82, 1.0) * smoothstep(0.28, 0.92, fresnel) * 0.20;
    dispersionRim += vec3(tint.r * 0.25, tint.g * 0.25, tint.b * 0.4) * neckTension * 0.24;

    // Specular studio glint across continuous curved liquid surface
    float specMain = pow(max(dot(N, H), 0.0), 96.0);
    float specBroad = pow(max(dot(N, H), 0.0), 18.0);

    // Crystal optical body: ultra-clear center, delicate Beer-Lambert absorption + crisp rim reflection
    vec3 bodyCol = refracted * mix(vec3(0.92), vec3(0.72) + tint * 0.45, 0.28);
    bodyCol += vec3(0.84, 0.90, 1.0) * fresnel * 0.34;
    bodyCol += dispersionRim;
    bodyCol += vec3(1.0) * (specMain * 0.56 + specBroad * 0.08);

    // Optical edge visibility while center remains transparently refined
    float bodyAlpha = clamp(0.14 + fresnel * 0.62 + specMain * 0.4 + neckTension * 0.16, 0.0, 0.94);
    float edgeMask = smoothstep(aa, -aa * 0.5, field);

    gl_FragColor = vec4(bodyCol * edgeMask, bodyAlpha * edgeMask);
  }
`;

function NodeIcon({ kind }: { kind: DropletNode["icon"] }) {
  if (kind === "ticket") return <MessageSquare className="w-3.5 h-3.5 text-blue-300" />;
  if (kind === "voice") return <Headphones className="w-3.5 h-3.5 text-cyan-300" />;
  if (kind === "radio") return <Radio className="w-3.5 h-3.5 text-violet-300" />;
  return <Shield className="w-3.5 h-3.5 text-emerald-300" />;
}

/**
 * Living Liquid Glass — Hero SDF Simulation Stage
 * Real GPU Signed Distance Field (`smin`) coalescence, surface tension attraction,
 * inelastic/viscous collision displacement, radial wave propagation, and optical refraction.
 */
export function LiquidPhysicsStage() {
  const router = useRouter();
  const { reducedMotion } = useLiquid();
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fgRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [webglReady, setWebglReady] = useState(true);
  const [glBackend, setGlBackend] = useState<"webgl2" | "webgl1" | "fallback">("webgl2");

  const nodesRef = useRef<DropletNode[]>(
    NODE_DEFS.map((d) => ({
      ...d,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      sx: 1,
      sy: 1,
      rot: 0,
      dragging: false,
      dragDist: 0,
      lastHitAt: 0,
    }))
  );

  const ripplesRef = useRef<StageRipple[]>([]);

  const dragMeta = useRef<{
    index: number;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    lastX: number;
    lastY: number;
    lastTime: number;
  } | null>(null);

  const pointerLocal = useRef<{ x: number; y: number; active: number; press: number }>({
    x: 0,
    y: 0,
    active: 0,
    press: 0,
  });

  useEffect(() => {
    if (reducedMotion) return;

    const canvas = canvasRef.current;
    const stage = stageRef.current;
    if (!canvas || !stage) return;

    const glOpts: WebGLContextAttributes = {
      alpha: true,
      antialias: true,
      premultipliedAlpha: true,
      depth: false,
      stencil: false,
      powerPreference: "high-performance",
    };

    const gl2 = canvas.getContext("webgl2", glOpts);
    const isWebGL2 = Boolean(gl2);
    const gl: WebGL2RenderingContext | WebGLRenderingContext | null =
      gl2 || canvas.getContext("webgl", glOpts);

    if (!gl) {
      setWebglReady(false);
      setGlBackend("fallback");
    }

    let prog: WebGLProgram | null = null;
    let buf: WebGLBuffer | null = null;
    let uRes: WebGLUniformLocation | null = null;
    let uDpr: WebGLUniformLocation | null = null;
    let uTime: WebGLUniformLocation | null = null;
    let uCenters: WebGLUniformLocation | null = null;
    let uKinematics: WebGLUniformLocation | null = null;
    let uTints: WebGLUniformLocation | null = null;
    let uProbe: WebGLUniformLocation | null = null;
    let uRipples: WebGLUniformLocation | null = null;

    if (gl) {
      const compile = (type: number, src: string) => {
        const s = gl.createShader(type);
        if (!s) return null;
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
          console.error("LiquidPhysicsStage shader error:", gl.getShaderInfoLog(s));
          gl.deleteShader(s);
          return null;
        }
        return s;
      };
      const vs = compile(gl.VERTEX_SHADER, isWebGL2 ? SDF_VERT_GL2 : SDF_VERT);
      const fs = compile(gl.FRAGMENT_SHADER, isWebGL2 ? SDF_FRAG_GL2 : SDF_FRAG);
      if (vs && fs) {
        prog = gl.createProgram();
        if (prog) {
          gl.attachShader(prog, vs);
          gl.attachShader(prog, fs);
          gl.linkProgram(prog);
          if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
            console.error("LiquidPhysicsStage link error:", gl.getProgramInfoLog(prog));
            gl.deleteProgram(prog);
            prog = null;
          }
        }
        gl.deleteShader(vs);
        gl.deleteShader(fs);
      }

      if (!prog) {
        setWebglReady(false);
        setGlBackend("fallback");
      } else {
        setGlBackend(isWebGL2 ? "webgl2" : "webgl1");
        gl.useProgram(prog);
        if (!isWebGL2) {
          buf = gl.createBuffer();
          gl.bindBuffer(gl.ARRAY_BUFFER, buf);
          gl.bufferData(
            gl.ARRAY_BUFFER,
            new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
            gl.STATIC_DRAW
          );
          const loc = gl.getAttribLocation(prog, "a_pos");
          gl.enableVertexAttribArray(loc);
          gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
        }

        uRes = gl.getUniformLocation(prog, "u_res");
        uDpr = gl.getUniformLocation(prog, "u_dpr");
        uTime = gl.getUniformLocation(prog, "u_time");
        uCenters = gl.getUniformLocation(prog, "u_centers");
        uKinematics = gl.getUniformLocation(prog, "u_kinematics");
        uTints = gl.getUniformLocation(prog, "u_tints");
        uProbe = gl.getUniformLocation(prog, "u_probe");
        uRipples = gl.getUniformLocation(prog, "u_ripples");

        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.clearColor(0, 0, 0, 0);
      }
    }

    // Offscreen Mipmapped Optical Substrate (StarKnightt TEXTURE_2D refraction foundation)
    let substrateTex: WebGLTexture | null = null;
    const substrateCanvas = document.createElement("canvas");
    const paintStageSubstrate = (w: number, h: number, scaleDpr: number) => {
      substrateCanvas.width = Math.max(1, Math.floor(w * scaleDpr));
      substrateCanvas.height = Math.max(1, Math.floor(h * scaleDpr));
      const ctx = substrateCanvas.getContext("2d");
      if (!ctx) return;
      ctx.scale(scaleDpr, scaleDpr);

      ctx.fillStyle = "#060916";
      ctx.fillRect(0, 0, w, h);

      const zenith = ctx.createRadialGradient(w * 0.5, 0, 0, w * 0.5, h * 0.5, Math.max(w, h) * 0.7);
      zenith.addColorStop(0, "rgba(76, 98, 175, 0.22)");
      zenith.addColorStop(1, "rgba(6, 9, 22, 0)");
      ctx.fillStyle = zenith;
      ctx.fillRect(0, 0, w, h);

      // Architectural refraction grid lines + calibrated drafting markers inside lens aperture
      ctx.strokeStyle = "rgba(165, 195, 255, 0.14)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let gx = 16; gx < w; gx += 28) {
        ctx.moveTo(Math.round(gx) + 0.5, 0);
        ctx.lineTo(Math.round(gx) + 0.5, h);
      }
      for (let gy = 14; gy < h; gy += 28) {
        ctx.moveTo(0, Math.round(gy) + 0.5);
        ctx.lineTo(w, Math.round(gy) + 0.5);
      }
      ctx.stroke();

      // Subtle architectural typography index behind droplets to reveal optical dome bending
      ctx.fillStyle = "rgba(210, 226, 255, 0.19)";
      ctx.font = '600 9px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const captions = ["01 THREADS", "02 VOICE", "03 AUDIA", "04 DEFENSE"];
      captions.forEach((cap, idx) => {
        const cx = w * ((idx + 0.5) / captions.length);
        ctx.fillText(cap, cx, h * 0.5);
      });
    };

    if (gl && prog && isWebGL2) {
      substrateTex = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, substrateTex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      const uTex = gl.getUniformLocation(prog, "u_tex");
      if (uTex) gl.uniform1i(uTex, 0);
    }

    const startAt = performance.now();
    let lastTs = startAt;
    let raf = 0;
    let wakeUntil = startAt + 1000;
    let probeSmooth = 0;

    const centersArr = new Float32Array(4 * 4);
    const kinArr = new Float32Array(4 * 4);
    const tintsArr = new Float32Array(4 * 3);
    NODE_DEFS.forEach((n, idx) => {
      tintsArr[idx * 3 + 0] = n.rgb[0];
      tintsArr[idx * 3 + 1] = n.rgb[1];
      tintsArr[idx * 3 + 2] = n.rgb[2];
    });
    const ripplesArr = new Float32Array(6 * 4);

    let dpr = Math.min(2, window.devicePixelRatio || 1);
    const syncCanvasSize = () => {
      const s = stageRef.current;
      const c = canvasRef.current;
      if (!s || !c || !gl) return;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      const cw = s.clientWidth || 500;
      const ch = s.clientHeight || 112;
      const pw = Math.max(1, Math.floor(cw * dpr));
      const ph = Math.max(1, Math.floor(ch * dpr));
      if (c.width !== pw || c.height !== ph || (substrateTex && substrateCanvas.width !== pw)) {
        c.width = pw;
        c.height = ph;
        gl.viewport(0, 0, pw, ph);
        if (substrateTex && isWebGL2) {
          paintStageSubstrate(cw, ch, dpr);
          gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, substrateTex);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, substrateCanvas);
          gl.generateMipmap(gl.TEXTURE_2D);
        }
      }
    };
    syncCanvasSize();

    const wake = (ms = 900) => {
      const until = performance.now() + ms;
      if (until > wakeUntil) wakeUntil = until;
      if (!raf) {
        lastTs = performance.now();
        raf = requestAnimationFrame(step);
      }
    };

    const step = (now: number) => {
      const dt = Math.min(0.032, Math.max(0.004, (now - lastTs) * 0.001));
      lastTs = now;

      const s = stageRef.current;
      const nodes = nodesRef.current;
      if (!s) {
        raf = 0;
        return;
      }

      syncCanvasSize();
      const stageW = s.clientWidth || 500;
      const stageH = s.clientHeight || 112;
      const isCompact = stageW < 480;
      const count = nodes.length;

      // Mobile spacing leaves clear optical gap between neighboring glass bodies
      const spacing = isCompact
        ? Math.max(78, (stageW - 18) / count)
        : Math.min(144, Math.max(96, (stageW - 44) / count));
      const halfW = isCompact ? 34 : 52;
      const halfH = isCompact ? 24 : 29;
      const baseOriginX = stageW * 0.5 - ((count - 1) * spacing) * 0.5;
      const baseCenterY = stageH * 0.5;

      // Pairwise fluid collision deformation, surface tension & wave emission
      const minDistX = halfW * 1.88;
      const minDistY = halfH * 1.85;
      const tensionRange = halfW * 2.55;

      for (let i = 0; i < count; i++) {
        const a = nodes[i];
        const ax = baseOriginX + i * spacing + a.x;
        const ay = baseCenterY + a.y;

        for (let j = i + 1; j < count; j++) {
          const b = nodes[j];
          const bx = baseOriginX + j * spacing + b.x;
          const by = baseCenterY + b.y;

          const dx = bx - ax;
          const dy = by - ay;
          const dist = Math.hypot(dx, dy) || 0.001;
          const nx = dx / dist;
          const ny = dy / dist;

          // Approximate directional collision radius
          const hitRadius = Math.hypot(nx * minDistX * 0.5, ny * minDistY * 0.5) * 1.9;

          if (dist < hitRadius) {
            const overlap = hitRadius - dist;
            const force = overlap * 32;

            if (!a.dragging) {
              a.vx -= nx * force;
              a.vy -= ny * force;
            }
            if (!b.dragging) {
              b.vx += nx * force;
              b.vy += ny * force;
            }

            // Fluid momentum transfer along contact normal
            const relVx = a.vx - b.vx;
            const relVy = a.vy - b.vy;
            const impact = relVx * nx + relVy * ny;
            if (impact > 0) {
              const jImp = impact * 0.36;
              if (!a.dragging) {
                a.vx -= nx * jImp;
                a.vy -= ny * jImp;
              }
              if (!b.dragging) {
                b.vx += nx * jImp;
                b.vy += ny * jImp;
              }
            }

            // Emit radial liquid wave on fresh contact
            if (now - a.lastHitAt > 200) {
              a.lastHitAt = now;
              b.lastHitAt = now;
              ripplesRef.current.push({
                x: (ax + bx) * 0.5,
                y: (ay + by) * 0.5,
                bornAt: now,
                strength: Math.min(1, 0.35 + overlap / 34),
              });
              if (ripplesRef.current.length > 6) ripplesRef.current.shift();
            }

            // Volume-conserving squish orthogonal to contact normal
            const squish = Math.min(0.12, overlap / 62);
            if (Math.abs(nx) >= Math.abs(ny)) {
              a.sx -= squish * 0.38;
              a.sy += squish * 0.32;
              b.sx -= squish * 0.38;
              b.sy += squish * 0.32;
            } else {
              a.sy -= squish * 0.38;
              a.sx += squish * 0.32;
              b.sy -= squish * 0.38;
              b.sx += squish * 0.32;
            }
          } else if (dist < tensionRange && (a.dragging || b.dragging)) {
            // Pre-contact surface-tension pull: boundaries subtly lean toward neighbor
            const prox = 1 - (dist - hitRadius) / Math.max(1, tensionRange - hitRadius);
            if (!a.dragging && b.dragging) {
              a.vx += nx * prox * 150 * dt;
              a.vy += ny * prox * 150 * dt;
            }
            if (!b.dragging && a.dragging) {
              b.vx -= nx * prox * 150 * dt;
              b.vy -= ny * prox * 150 * dt;
            }
          }
        }
      }

      // Single droplet critically-damped fluid spring recovery (zero overshoot bounce)
      let totalEnergy = 0;
      for (let i = 0; i < count; i++) {
        const node = nodes[i];
        const homeX = baseOriginX + i * spacing;
        const homeY = baseCenterY;

        if (!node.dragging) {
          let magFx = 0;
          let magFy = 0;
          if (pointerLocal.current.active > 0.1) {
            const curX = homeX + node.x;
            const curY = homeY + node.y;
            const dxp = pointerLocal.current.x - curX;
            const dyp = pointerLocal.current.y - curY;
            const distP = Math.hypot(dxp, dyp);
            if (distP < 105) {
              const p = 1 - distP / 105;
              magFx = dxp * p * 0.95;
              magFy = dyp * p * 0.95;
            }
          }

          // Overdamped/viscous liquid settling (k = 135, c = 21.5 -> zeta ≈ 0.93)
          const k = 135;
          const c = 21.5;
          const ax = -k * node.x - c * node.vx + magFx * 28;
          const ay = -k * node.y - c * node.vy + magFy * 28;

          node.vx += ax * dt;
          node.vy += ay * dt;
          node.x += node.vx * dt;
          node.y += node.vy * dt;
        }

        const speed = Math.hypot(node.vx, node.vy);
        const speedStretch = Math.min(0.095, speed / 2200);
        const vxRatio = speed > 1 ? Math.abs(node.vx) / speed : 0.5;
        const targetSx = node.dragging ? 1.045 : 1 + speedStretch * (vxRatio - 0.35);
        const targetSy = node.dragging ? 1.025 : 1 + speedStretch * ((1 - vxRatio) - 0.35);

        node.sx += (targetSx - node.sx) * Math.min(1, 18 * dt);
        node.sy += (targetSy - node.sy) * Math.min(1, 18 * dt);
        node.rot += ((Math.max(-6, Math.min(6, node.vx * 0.008))) - node.rot) * Math.min(1, 15 * dt);

        const posX = homeX + node.x;
        const posY = homeY + node.y;

        // Populate GLSL uniforms in device pixel units
        centersArr[i * 4 + 0] = posX * dpr;
        centersArr[i * 4 + 1] = posY * dpr;
        centersArr[i * 4 + 2] = halfW * dpr;
        centersArr[i * 4 + 3] = halfH * dpr;

        kinArr[i * 4 + 0] = node.vx;
        kinArr[i * 4 + 1] = node.vy;
        kinArr[i * 4 + 2] = node.sx;
        kinArr[i * 4 + 3] = node.sy;

        // Sync sharp HTML foreground content directly over SDF liquid body
        const fgEl = fgRefs.current[i];
        if (fgEl) {
          fgEl.style.transform = `translate3d(${posX.toFixed(2)}px, ${posY.toFixed(2)}px, 0) translate(-50%, -50%) scale(${node.sx.toFixed(4)}, ${node.sy.toFixed(4)}) rotate(${node.rot.toFixed(2)}deg)`;
        }

        totalEnergy +=
          Math.abs(node.vx) +
          Math.abs(node.vy) +
          Math.abs(node.x) * 7 +
          Math.abs(node.y) * 7;
      }

      // Smooth pointer activity & expire waves
      probeSmooth += (pointerLocal.current.active - probeSmooth) * Math.min(1, 14 * dt);
      ripplesRef.current = ripplesRef.current.filter((r) => now - r.bornAt < 1300);

      // Draw real-time WebGL SDF Liquid Shader
      if (gl && prog && uRes) {
        ripplesArr.fill(-1);
        for (let r = 0; r < ripplesRef.current.length && r < 6; r++) {
          const rp = ripplesRef.current[r];
          ripplesArr[r * 4 + 0] = rp.x * dpr;
          ripplesArr[r * 4 + 1] = rp.y * dpr;
          ripplesArr[r * 4 + 2] = (now - rp.bornAt) * 0.001;
          ripplesArr[r * 4 + 3] = rp.strength;
        }

        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform2f(uRes, canvasRef.current!.width, canvasRef.current!.height);
        gl.uniform1f(uDpr, dpr);
        gl.uniform1f(uTime, (now - startAt) * 0.001);
        gl.uniform4fv(uCenters, centersArr);
        gl.uniform4fv(uKinematics, kinArr);
        gl.uniform3fv(uTints, tintsArr);
        gl.uniform4f(
          uProbe,
          pointerLocal.current.x * dpr,
          pointerLocal.current.y * dpr,
          probeSmooth,
          pointerLocal.current.press
        );
        gl.uniform4fv(uRipples, ripplesArr);
        gl.drawArrays(gl.TRIANGLES, 0, isWebGL2 ? 3 : 6);
      }

      const activeWaves = ripplesRef.current.length > 0;
      if (now < wakeUntil || totalEnergy > 0.35 || activeWaves || dragMeta.current !== null || probeSmooth > 0.04) {
        raf = requestAnimationFrame(step);
      } else {
        raf = 0;
      }
    };

    raf = requestAnimationFrame(step);

    const onPointerMove = (e: PointerEvent) => {
      const s = stageRef.current;
      if (!s) return;
      const rect = s.getBoundingClientRect();
      pointerLocal.current.x = e.clientX - rect.left;
      pointerLocal.current.y = e.clientY - rect.top;
      const inside =
        e.clientX >= rect.left - 36 &&
        e.clientX <= rect.right + 36 &&
        e.clientY >= rect.top - 36 &&
        e.clientY <= rect.bottom + 36;
      pointerLocal.current.active = inside ? 1 : 0;

      if (dragMeta.current !== null) {
        const d = dragMeta.current;
        const node = nodesRef.current[d.index];
        const now = performance.now();
        const dt = Math.max(8, now - d.lastTime);
        const nx = d.origX + (e.clientX - d.startX);
        const ny = d.origY + (e.clientY - d.startY);

        node.vx = ((nx - node.x) / dt) * 1000;
        node.vy = ((ny - node.y) / dt) * 1000;
        node.x = Math.max(-210, Math.min(210, nx));
        node.y = Math.max(-44, Math.min(44, ny));
        node.dragDist = Math.hypot(e.clientX - d.startX, e.clientY - d.startY);

        d.lastX = e.clientX;
        d.lastY = e.clientY;
        d.lastTime = now;
        wake(950);
      } else if (inside) {
        wake(450);
      }
    };

    const onPointerUp = () => {
      pointerLocal.current.press = 0;
      if (dragMeta.current !== null) {
        const idx = dragMeta.current.index;
        const node = nodesRef.current[idx];
        node.dragging = false;
        node.vx = Math.max(-850, Math.min(850, node.vx * 0.65));
        node.vy = Math.max(-360, Math.min(360, node.vy * 0.65));
        dragMeta.current = null;
        wake(1100);
      }
    };

    const onResize = () => {
      syncCanvasSize();
      wake(350);
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerup", onPointerUp, { passive: true });
    window.addEventListener("pointercancel", onPointerUp, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
      window.removeEventListener("resize", onResize);
      if (gl) {
        if (substrateTex) gl.deleteTexture(substrateTex);
        if (buf) gl.deleteBuffer(buf);
        if (prog) gl.deleteProgram(prog);
      }
    };
  }, [reducedMotion]);

  const handleNodeDown = (idx: number, e: React.PointerEvent<HTMLDivElement>) => {
    const node = nodesRef.current[idx];
    const s = stageRef.current;
    if (reducedMotion || !s) return;

    const rect = s.getBoundingClientRect();
    const lx = e.clientX - rect.left;
    const ly = e.clientY - rect.top;

    pointerLocal.current.x = lx;
    pointerLocal.current.y = ly;
    pointerLocal.current.active = 1;
    pointerLocal.current.press = 1;

    dragMeta.current = {
      index: idx,
      startX: e.clientX,
      startY: e.clientY,
      origX: node.x,
      origY: node.y,
      lastX: e.clientX,
      lastY: e.clientY,
      lastTime: performance.now(),
    };
    node.dragging = true;
    node.dragDist = 0;

    ripplesRef.current.push({
      x: lx,
      y: ly,
      bornAt: performance.now(),
      strength: 1.0,
    });
    if (ripplesRef.current.length > 6) ripplesRef.current.shift();

    liquidEngine.emitImpulse({
      x: e.clientX,
      y: e.clientY,
      strength: 0.9,
      radius: 150,
    });
  };

  return (
    <div className="mt-10 max-w-2xl mx-auto">
      <div
        ref={stageRef}
        className="relative h-24 sm:h-28 select-none overflow-visible"
      >
        {/* True Real-Time GLSL Signed Distance Field Optical Liquid Canvas */}
        {!reducedMotion && (
          <canvas
            ref={canvasRef}
            aria-hidden="true"
            data-gl-backend={glBackend}
            className="absolute inset-0 w-full h-full pointer-events-none z-0"
          />
        )}

        {/* Interactive Crisp Label Overlay synced to SDF Fluid Coordinates */}
        <div className="relative z-10 w-full h-full">
          {NODE_DEFS.map((node, i) => (
            <div
              key={`fg-${node.id}`}
              ref={(el) => {
                fgRefs.current[i] = el;
              }}
              role="button"
              tabIndex={0}
              aria-label={`Drag to collide or tap to open ${node.label} (${node.sub})`}
              onPointerDown={(e) => handleNodeDown(i, e)}
              onClick={() => {
                if (nodesRef.current[i].dragDist < 7) {
                  router.push(node.href);
                }
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  router.push(node.href);
                }
              }}
              className={`absolute top-0 left-0 w-[68px] sm:w-[104px] h-[48px] sm:h-[58px] rounded-full flex flex-col items-center justify-center cursor-grab active:cursor-grabbing touch-none focus:outline-none focus-visible:ring-1 focus-visible:ring-white/40 ${
                reducedMotion || !webglReady
                  ? "liquid-glass liquid-glass-capsule"
                  : "bg-transparent border-0"
              }`}
              style={
                reducedMotion
                  ? {
                      left: `${((i + 0.5) / NODE_DEFS.length) * 100}%`,
                      top: "50%",
                      transform: "translate(-50%, -50%)",
                    }
                  : undefined
              }
            >
              <div className="flex items-center gap-1.5 pointer-events-none">
                <NodeIcon kind={node.icon} />
                <span className="text-[11px] sm:text-xs font-medium text-white tracking-tight">
                  {node.label}
                </span>
              </div>
              <span className="text-[9px] font-mono text-slate-300/75 mt-0.5 pointer-events-none">
                {node.sub}
              </span>
            </div>
          ))}
        </div>
      </div>

      <p className="mt-2 text-[11px] font-mono text-slate-400/75 text-center">
        Drag droplets together to deform, bridge &amp; coalesce · Tap to open console
      </p>
    </div>
  );
}
