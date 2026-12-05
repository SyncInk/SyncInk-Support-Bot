# Physics & Multi-Surface Interaction Architecture

Guidelines separating upstream single-lens spring kinematics from multi-surface
collision, capillary cohesion, and wake management.

## 1. Upstream Single-Lens Kinematics (`liquid-glass.tsx`)

- **Frame Delta Clamping**: Clamp `dt` to `[0.001, 0.05]` seconds so tab switches or
  GC pauses never explode integration steps.
- **Follower Spring**:
  ```ts
  vx += (tx - px) * 130 * dt;
  vy += (ty - py) * 130 * dt;
  const damp = Math.exp(-14 * dt);
  vx *= damp;
  vy *= damp;
  px += vx * dt;
  py += vy * dt;
  ```
- **Stretch & Secondary Wobble Oscillator**:
  ```ts
  const stretchTarget = Math.min(speed / 4500, 0.42);
  stretch += (stretchTarget - stretch) * (1 - Math.exp(-12 * dt));

  const wobbleTarget = reducedMotion ? 0 : Math.min(speed / 2200, 1);
  wobbleVel += (wobbleTarget - wobble) * 40 * dt;
  wobbleVel *= Math.exp(-4.2 * dt);
  wobble += wobbleVel * dt;
  ```
- **Click Press Impulse**:
  Damped cosine bounce `1 - 0.16 * exp(-9 * t) * cos(16 * t)` over `t < 1.2s`.

## 2. Extended Multi-Surface Solver (`liquid-glass-field.tsx` / `liquid-physics.ts`)

When simulating `N` independently interactive surfaces `{ id, x, y, homeX, homeY, radius, vx, vy, sx, sy, wobble, dragging }`:

1. **Home-Anchor Restoring Spring (Near-Critically Damped)**:
   Each un-dragged node pulls back to its layout anchor with critical/sub-critical
   damping ratio `zeta ~ 0.85–0.92` (`k ~ 135–195`, `c ~ 21.5–25.5`) so displacement
   settles organically like viscous liquid rather than vibrating like a rubber ball.
2. **Pairwise Surface Tension & Collision Deformation**:
   For each pair `(i, j)`:
   - Let `dist = hypot(dx, dy)`, `touchDist = ri + rj`.
   - **Capillary Attraction Zone** (`touchDist < dist < touchDist + pullRange`):
     Apply subtle attractive spring pull pulling near boundaries slightly toward the
     merged GPU SDF meniscus neck.
   - **Contact Compression & Repulsive Impulse** (`dist < touchDist`):
     - Compute overlap `pen = touchDist - dist`.
     - If one node is `dragging`, push the neighboring un-dragged node smoothly out of
       the overlap envelope along normal `n = (dx/dist, dy/dist)` (`posB += n * pen * 0.46`)
       and couple momentum (`vB += n * impulse`).
     - Trigger anisotropic volume-conserving squash-and-stretch (`sx` compresses along
       collision normal while `sy` expands orthogonally so apparent area stays constant).
3. **Idle Auto-Sleep**:
   Track `active = maxSpeed > 0.4 || maxOffset > 0.25 || ripples.length > 0 || pointerHovering`.
   Allow a short settle window (`~800 ms`), then halt `requestAnimationFrame` until the next
   `pointermove`, `pointerdown`, or resize event.
