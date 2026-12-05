# Shader Mathematics — Liquid Glass WebGL2 Reference

Complete reference for the `#version 300 es` GLSL shader kernels derived from
`StarKnightt/liquid-glass` (MIT) and extended for multi-surface optical simulation.

## 1. Fullscreen Triangle Geometry

Instead of uploading a vertex quad buffer, derive normalized screen coordinates
directly from `gl_VertexID` (indices `0, 1, 2`):

```glsl
#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}
```

Covers `[0, 2] x [0, 2]` mapped to NDC `[-1, 3]`, rasterizing the entire viewport in
a single triangle with zero vertex buffer bindings.

## 2. Single-Lens Hemisphere Dome & Motion Deformation

```glsl
// Motion squash-and-stretch in lens-local space q = frag - lensC
if (stretch > 0.001) {
  vec2 tangent = vec2(dir.y, -dir.x);
  float a = dot(q, dir) / (1.0 + stretch);
  float b = dot(q, tangent) * (1.0 + stretch * 0.5);
  q = dir * a + tangent * b;
}

// Low-order harmonic rim oscillation
float ang = atan(q.y, q.x);
float wob = uMotion.w * (
    0.030 * sin(ang * 3.0 + uTime * 2.1)
  + 0.022 * sin(ang * 5.0 - uTime * 3.3)
  + 0.014 * sin(ang * 7.0 + uTime * 4.7)
) + 0.006 * sin(ang * 2.0 + uTime * 0.8);

float Rw = R * (1.0 + wob);
float r = length(q);
float r01 = clamp(r / Rw, 0.0, 1.0);
float h = sqrt(max(1.0 - r01 * r01, 0.0));
vec3 N = normalize(vec3(q / Rw, h * 1.15));
```

## 3. Traveling Wave-Packet Click Ripples

Each ripple `uRipples[i] = vec4(originX, originY, ageSec, amplitude)` propagates radially
at `520.0 * uDpr` px/s inside a Gaussian wave packet of width `90.0 * uDpr`:

```glsl
float front = rp.z * 520.0 * uDpr;
float x = (dist - front) / (90.0 * uDpr);
float wave = sin(x * 6.2831853) * exp(-x * x * 3.0);
float atten = exp(-rp.z * 2.2) * exp(-dist / (900.0 * uDpr));
off += (d / dist) * wave * atten * rp.w * 14.0 * uDpr;
```

## 4. Chromatic Dispersion & Frosted Sampling

Center magnification `uMag` combines with edge ray bending `bend = 1.0 - h`:

```glsl
vec2 mfrag = lensC + (frag - lensC) / uMag;
vec2 refr = -N.xy * (1.0 - h) * uRefract * R * 0.9;
float ca = 0.16 * uRefract;

// 3-channel dispersive sample across 5-tap disk:
// R -> refr * (1.0 + ca), G -> refr, B -> refr * (1.0 - ca)
```

## 5. Multi-Surface SDF Smooth-Union (`sminCubic`) & Height Normals

To fuse `N` independent lenses or rounded capsules into a continuous liquid
envelope with visible surface-tension necks:

```glsl
float sminCubic(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / max(k, 0.0001);
  return min(a, b) - h * h * h * k * (1.0 / 6.0);
}
```

When evaluating multiple shapes `d0..dn`, fuse iteratively via `field = sminCubic(field, di, k)`,
weight interior tints via `exp(-max(0.0, di) / band)`, and compute exact curvature
normals via 4-tap central differences over total surface height `evalHeight(px)`
(smooth dome bevel + traveling wave offset).

## 6. Blinn-Phong + Schlick Fresnel Rim Lighting

```glsl
vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
float ndh = max(dot(N, H), 0.0);
float spec = pow(ndh, 90.0) * 0.9 + pow(ndh, 18.0) * 0.18;
float fresnel = pow(1.0 - max(N.z, 0.0), 2.5);
```

In multi-surface fields with Schlick approximation (`F0 = 0.032`):

```glsl
float cosTheta = clamp(dot(N, V), 0.0, 1.0);
float fresnel = 0.032 + 0.968 * pow(1.0 - cosTheta, 4.1);
```
