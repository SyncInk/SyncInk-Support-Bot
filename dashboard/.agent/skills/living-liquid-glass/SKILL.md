---
name: living-liquid-glass
description: >-
  Engineer, integrate, and debug GPU-accelerated WebGL2 Liquid Glass components and
  multi-surface optical fluid engines based on StarKnightt/liquid-glass. Use when
  building, styling, or optimizing real-time GLSL refractive lenses, SDF droplets,
  chromatic aberration, spring cursor physics, collision-responsive merging, or
  touch-interactive optical UI surfaces in React and Next.js.
---

# Living Liquid Glass Engineering Skill

Build, configure, and extend real-time optical Liquid Glass surfaces in React and
Next.js using raw WebGL2 (`#version 300 es`) fragment shaders and spring-coupled
signed distance fields.

## Official Source & Attribution

- **Upstream Repository**: https://github.com/StarKnightt/liquid-glass
- **Author**: Prasenjit (`StarKnightt`)
- **License**: MIT License (full copyright notice in [references/ATTRIBUTION.md](./references/ATTRIBUTION.md))
- **Upstream Baseline**: Single cursor-following WebGL2 SDF lens (`LiquidGlass` in
  `src/components/ui/liquid-glass.tsx`) with zero runtime dependencies. Multi-surface
  merging, pairwise collision deformation, and DOM-coupled stage droplets are implemented
  separately in `src/components/ui/liquid-glass-field.tsx` and
  `src/components/liquid/LiquidPhysicsStage.tsx`.

---

## Installation & Compatibility Checklist

Before installing into any React or Next.js codebase, verify compatibility:

1. **Framework & React Version**:
   - Upstream declares React 19 and Next.js 16 / Tailwind v4, but the source component
     uses only standard Client Component hooks (`"use client"`, `useEffect`, `useRef`),
     `PointerEvent`, Canvas 2D offscreen textures, and WebGL2. It compiles and runs cleanly
     on **React 18+** and **Next.js 14+ App Router**.
2. **TypeScript Path Alias**:
   - Confirm `tsconfig.json` maps `@/*` (e.g., `@/components/ui/liquid-glass`).
3. **One-Command Install (when `npx` + `shadcn/ui` CLI are available)**:
   ```bash
   npx shadcn@latest add https://starknightt.github.io/liquid-glass/r/liquid-glass.json
   ```
   Requires `components.json` in the web root (`styles` / `aliases.ui`).
4. **Manual Install (when `npx`, `npm`, or `components.json` is unavailable)**:
   - Copy upstream `registry/new-york/liquid-glass/liquid-glass.tsx` directly into
     `src/components/ui/liquid-glass.tsx` with the MIT copyright header preserved.
   - Install `src/components/ui/liquid-glass-field.tsx` for multi-surface SDF merging,
     collision physics, and dynamic cursor lighting. Zero extra npm packages required.

---

## Technical Architecture

Keep the upstream single-lens renderer and multi-surface engine cleanly separated:

| Module | Role | Capabilities |
| :--- | :--- | :--- |
| `@/components/ui/liquid-glass` | Upstream single-lens WebGL2 renderer | Offscreen 2D text texture + mipmaps, fullscreen triangle (`gl_VertexID`), single SDF lens, Lissajous idle drift, click ripples, 2D fallback |
| `@/components/ui/liquid-glass-field` | Extended multi-surface WebGL2 SDF engine | Up to 8 independent interactive droplets/capsules, `sminCubic` metaball merging, capillary neck attraction, elastic collision displacement, dynamic lighting |
| `@/components/liquid/LiquidPhysicsStage` | Site-integrated interactive stage | WebGL2 (`#version 300 es`) with WebGL1 automatic fallback driving live DOM bot navigation pills, ripples, and keyboard/touch focus |

Detailed equations live in [references/shader-math.md](./references/shader-math.md)
and [references/physics-architecture.md](./references/physics-architecture.md).

---

## WebGL2 & GLSL Implementation Guidelines

1. **Fullscreen Triangle Without Vertex Buffers**:
   Emit a single triangle covering clip space via `gl_VertexID` inside `#version 300 es`:
   ```glsl
   vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
   gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
   ```
   Invoke with `gl.drawArrays(gl.TRIANGLES, 0, 3)` — zero VBO allocations needed.
2. **Coordinate System Parity**:
   - `gl_FragCoord.xy` uses bottom-left origin in physical device pixels (`canvas.width` x `canvas.height`).
   - Convert DOM `PointerEvent` coordinates via `(clientX - rect.left) * sx` and `(rect.bottom - clientY) * sy` for WebGL2 bottom-left shaders, or flip `v_uv` consistently for top-left DOM `getBoundingClientRect()` alignment.
3. **Texture Upload & Mipmaps**:
   Upload offscreen 2D canvases with `gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)`, `CLAMP_TO_EDGE`, `LINEAR_MIPMAP_LINEAR` minification, and `gl.generateMipmap(gl.TEXTURE_2D)`.
4. **Always Validate Shaders & Clean Up GPU Objects**:
   Check `gl.getShaderParameter(shader, gl.COMPILE_STATUS)` and `gl.getProgramParameter(program, gl.LINK_STATUS)`, log shader info on failure, and delete textures, buffers, and programs in `useEffect` cleanup.

---

## Optical Rendering & Refraction Guidelines

1. **Dome SDF & 3D Surface Normal**:
   Evaluate signed distance `d = length(q) - Rw`. Inside (`d < 0`), compute dome elevation `h = sqrt(max(1.0 - r01 * r01, 0.0))` or finite-difference height gradients across merged SDFs to construct the unit normal `N`.
2. **Crystal Clarity Over Heavy Frost**:
   - Magnify near the lens crown: `mfrag = lensC + (frag - lensC) / uMag`.
   - Bend rays outward toward high-curvature edges (`bend = 1.0 - h`) scaled by `uRefract`.
   - Apply subtle RGB chromatic dispersion (`refr * (1.0 + ca)`, `refr`, `refr * (1.0 - ca)` with `ca ~ 0.14–0.16 * uRefract`).
   - Keep `frost` low (`0.0–0.18`) for crystal optical clarity rather than milky blur.
3. **Specular & Schlick Fresnel Rim Lighting**:
   Combine a crisp Blinn-Phong top-left specular highlight (`pow(ndh, 90.0)`) with grazing Schlick Fresnel reflection (`pow(1.0 - max(N.z, 0.0), 2.5..4.0)`) and an anti-aliased edge rim (`smoothstep(aa * 2.5, 0.0, abs(d))`).
4. **Extended Multi-Surface Lighting**:
   In multi-node mode, shift light vector `L` subtly toward the active pointer/touch coordinate and brighten coalesced meniscus necks (`minD - field`) to accentuate thickness transitions.

---

## Liquid Movement, Physics & Multi-Surface Collision

1. **Upstream Single-Lens Spring Physics**:
   - Clamp frame delta: `dt = Math.min(Math.max(now - prev, 0.001), 0.05)`.
   - Semi-implicit Euler follower: `v += (target - pos) * 130 * dt; v *= Math.exp(-14 * dt); pos += v * dt`.
   - Velocity-aligned squash-and-stretch along motion vector `dir` and orthogonal `tangent`, plus harmonic rim wobble (`sin(3*ang)`, `sin(5*ang)`, `sin(7*ang)`) excited by speed and decaying exponentially.
2. **Multi-Surface Merging & Collision Response**:
   - **GPU SDF Union**: Combine N lens/capsule SDFs with polynomial cubic smooth-minimum `sminCubic(a, b, k)` (`k ~ 20–26 * dpr`) so liquid envelopes pull together into continuous necks before geometry centers intersect.
   - **CPU Surface Tension & Impulse**: Within a narrow near-contact envelope (`0 < gap < tensionRange`), apply gentle attractive pull along the center-to-center axis; upon overlap (`gap < 0`), apply spring repulsion + velocity-damped impulse transfer + volume-conserving squash (`sx`, `sy`).
   - **Visco-Elastic Recovery**: Use near-critical damping (`zeta ~ 0.85–0.92`) on displaced nodes so surfaces rebound organically without rubbery overshoot.

---

## Cursor, Touch, Performance & Responsive Rules

1. **Pointer & Touch Parity**:
   Bind `pointermove`, `pointerdown`, `pointerup`, `pointercancel`, and `pointerleave`. Use `touch-none select-none` on interactive canvas stages and `setPointerCapture` during active droplet drags.
2. **Accessibility (`prefers-reduced-motion`)**:
   Query `window.matchMedia("(prefers-reduced-motion: reduce)")`. When enabled, zero out idle Lissajous drift, rim wobble (`wobbleTarget = 0`), and automatic ambient ripples while preserving static legible optics.
3. **60 FPS Budget & Idle Sleep**:
   - Cap device pixel ratio at `Math.min(window.devicePixelRatio || 1, 2)`.
   - Debounce `ResizeObserver` callbacks (~150 ms) before repainting offscreen textures.
   - In overlay/multi-node stages, suspend `requestAnimationFrame` when velocities, ripples, and pointer probe settle (`wakeUntil`), waking immediately on pointer/touch events.
4. **Mobile Responsive Layout**:
   Scale radii (`lensRadius * dpr`) dynamically to viewport width (`min-w`, clamped spacing) so multi-droplet layouts maintain positive clearance (`>= 12 px` gap at `390 px` mobile width) with zero horizontal scroll (`scrollWidth <= innerWidth`).
5. **Strict WebGL2 -> WebGL1 -> 2D/CSS Fallback**:
   Never assume WebGL2 succeeds in restricted sandboxes. Fall back cleanly to WebGL1 or 2D canvas draw (`drawImage(textCanvas, 0, 0)`) / static CSS crystal borders.

---

## React / Next.js Integration Guidelines

- Always mark components importing WebGL/DOM APIs with `"use client"` at line 1.
- Defer canvas/window access exclusively inside `useEffect` (safe for Next.js SSR/SSG pre-rendering).
- Set `prefetch={false}` on `<Link>` targets pointing to authenticated routes (e.g. `/dashboard/*`) inside marketing/404 pages to avoid cross-origin or unauthenticated RSC redirect errors under strict CSP (`connect-src 'self'`).

---

## Verification & Troubleshooting Checklist

Run these checks after modifying shaders, physics constants, or React wrappers:

1. **Typecheck & Production Build**:
   Run `tsc --noEmit` and `next build` to confirm zero GLSL template or TypeScript regressions across both `"use client"` components and SSR routes.
2. **Live Browser Audit (Desktop `1440x900` & Mobile `390x844`)**:
   - Confirm zero WebGL shader compile/link errors in browser console.
   - Confirm zero CSP violations and zero HTTP 500 responses.
   - Test dragging/clicking across lenses/droplets: confirm collision displacement (> 0 px), SDF neck visibility, traveling wave-packet ripples, smooth damped settle, and mobile droplet clearance with zero horizontal overflow.
   - Verify reduced-motion mode freezes idle drift and wobble cleanly.
