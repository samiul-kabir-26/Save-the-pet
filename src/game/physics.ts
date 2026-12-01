import { closestPointOnSegment } from './geometry';

export interface Body {
  id: number;
  kind: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** radius in world units */
  r: number;
  invMass: number;
  restitution: number;
  /** 0 = frictionless, 1 = fully damped tangentially */
  friction: number;
  gravityScale: number;
  alive: boolean;
  /** entity age in seconds (fuses, lifetimes) */
  age: number;
  /** locomotion speed for self-propelled bodies (bees) */
  speed?: number;
  /** linear damping per second, 0 = none */
  damping?: number;
}

/** A static capsule collider. `halfWidth` is the stroke half-thickness. */
export interface Segment {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  halfWidth: number;
}

const MAX_SPEED = 2400;

export function createBody(init: Partial<Body> & { x: number; y: number }): Body {
  return {
    id: init.id ?? 0,
    kind: init.kind ?? 'ball',
    x: init.x,
    y: init.y,
    vx: init.vx ?? 0,
    vy: init.vy ?? 0,
    r: init.r ?? 16,
    invMass: init.invMass ?? 1,
    restitution: init.restitution ?? 0.35,
    friction: init.friction ?? 0.15,
    gravityScale: init.gravityScale ?? 1,
    alive: init.alive ?? true,
    age: init.age ?? 0,
    speed: init.speed,
    damping: init.damping,
  };
}

function resolveBodySegment(b: Body, s: Segment): void {
  const c = closestPointOnSegment(b.x, b.y, s.ax, s.ay, s.bx, s.by);
  let dx = b.x - c.x;
  let dy = b.y - c.y;
  const d2 = dx * dx + dy * dy;
  const rad = b.r + s.halfWidth;
  if (d2 > rad * rad) return;

  let d = Math.sqrt(d2);
  let nx: number;
  let ny: number;
  if (d > 1e-6) {
    nx = dx / d;
    ny = dy / d;
  } else {
    // Degenerate: derive a normal from the segment and keep the body on its
    // existing side so it never teleports through the barrier.
    const sx = s.bx - s.ax;
    const sy = s.by - s.ay;
    const len = Math.hypot(sx, sy) || 1;
    nx = -sy / len;
    ny = sx / len;
    if (nx * dx + ny * dy < 0) {
      nx = -nx;
      ny = -ny;
    }
    d = 0;
  }

  const penetration = rad - d;
  b.x += nx * penetration;
  b.y += ny * penetration;

  const vn = b.vx * nx + b.vy * ny;
  if (vn < 0) {
    b.vx -= (1 + b.restitution) * vn * nx;
    b.vy -= (1 + b.restitution) * vn * ny;
  }

  // Tangential damping so things slide off a drawn line instead of sticking.
  const tx = -ny;
  const ty = nx;
  const vt = b.vx * tx + b.vy * ty;
  const kept = vt * (1 - b.friction);
  b.vx += (kept - vt) * tx;
  b.vy += (kept - vt) * ty;
}

function resolvePair(a: Body, b: Body): void {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const rad = a.r + b.r;
  const d2 = dx * dx + dy * dy;
  if (d2 > rad * rad || d2 < 1e-9) return;

  const d = Math.sqrt(d2);
  const nx = dx / d;
  const ny = dy / d;

  const totalInvMass = a.invMass + b.invMass;
  if (totalInvMass <= 0) return;

  const penetration = rad - d;
  a.x -= nx * penetration * (a.invMass / totalInvMass);
  a.y -= ny * penetration * (a.invMass / totalInvMass);
  b.x += nx * penetration * (b.invMass / totalInvMass);
  b.y += ny * penetration * (b.invMass / totalInvMass);

  const rvx = b.vx - a.vx;
  const rvy = b.vy - a.vy;
  const vn = rvx * nx + rvy * ny;
  if (vn > 0) return;

  const e = Math.min(a.restitution, b.restitution);
  const j = (-(1 + e) * vn) / totalInvMass;
  a.vx -= j * nx * a.invMass;
  a.vy -= j * ny * a.invMass;
  b.vx += j * nx * b.invMass;
  b.vy += j * ny * b.invMass;
}

export interface StepOptions {
  gravity?: number;
  /** Sub-steps per call; keeps fast bodies from tunnelling through thin lines. */
  substeps?: number;
  /** Bodies collide with each other. */
  bodyCollisions?: boolean;
}

/**
 * Advance the world by `dt` seconds. Deterministic and free of rendering
 * concerns, so it can be unit-tested in isolation.
 */
export function stepWorld(
  bodies: Body[],
  segments: Segment[],
  dt: number,
  options: StepOptions = {},
): void {
  const gravity = options.gravity ?? 2100;
  const substeps = Math.max(1, options.substeps ?? 2);
  const collidePairs = options.bodyCollisions ?? true;

  for (let s = 0; s < substeps; s++) {
    const h = dt / substeps;

    for (const b of bodies) {
      if (!b.alive || b.invMass <= 0) continue;
      b.age += h;
      b.vy += gravity * b.gravityScale * h;
      if (b.damping) {
        const k = Math.max(0, 1 - b.damping * h);
        b.vx *= k;
        b.vy *= k;
      }
      const speed = Math.hypot(b.vx, b.vy);
      if (speed > MAX_SPEED) {
        b.vx = (b.vx / speed) * MAX_SPEED;
        b.vy = (b.vy / speed) * MAX_SPEED;
      }
      b.x += b.vx * h;
      b.y += b.vy * h;
    }

    for (let iter = 0; iter < 2; iter++) {
      for (const b of bodies) {
        if (!b.alive || b.invMass <= 0) continue;
        for (const seg of segments) resolveBodySegment(b, seg);
      }
      if (collidePairs) {
        for (let i = 0; i < bodies.length; i++) {
          const a = bodies[i]!;
          if (!a.alive) continue;
          for (let j = i + 1; j < bodies.length; j++) {
            const b = bodies[j]!;
            if (!b.alive) continue;
            if (a.kind === 'bee' && b.kind === 'bee') continue; // swarms overlap
            resolvePair(a, b);
          }
        }
      }
    }
  }
}

/** True when two circles overlap. Used for hazard-vs-pet checks. */
export function circlesOverlap(
  ax: number,
  ay: number,
  ar: number,
  bx: number,
  by: number,
  br: number,
): boolean {
  const dx = bx - ax;
  const dy = by - ay;
  const rad = ar + br;
  return dx * dx + dy * dy <= rad * rad;
}
