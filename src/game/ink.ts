import type { Segment } from './physics';
import type { Vec } from './geometry';

export type StarCount = 1 | 2 | 3;

export interface Stroke {
  points: Vec[];
  /** total polyline length, in world units */
  length: number;
}

export function strokeLength(points: Vec[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!;
    const b = points[i]!;
    total += Math.hypot(b.x - a.x, b.y - a.y);
  }
  return total;
}

/**
 * Truncate a stroke so it never exceeds the remaining ink. Returns the clipped
 * points plus whether the budget ran out. Pure: safe to call every input event.
 */
export function clipStroke(
  points: Vec[],
  budget: number,
): { points: Vec[]; used: number; exhausted: boolean } {
  if (points.length < 2) return { points: points.slice(), used: 0, exhausted: false };

  const out: Vec[] = [points[0]!];
  let used = 0;

  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!;
    const b = points[i]!;
    const segLen = Math.hypot(b.x - a.x, b.y - a.y);
    if (used + segLen <= budget) {
      out.push(b);
      used += segLen;
      continue;
    }
    const remaining = budget - used;
    if (remaining > 0.01) {
      const t = remaining / segLen;
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
      used = budget;
    }
    return { points: out, used, exhausted: true };
  }

  return { points: out, used, exhausted: false };
}

/** Drop points closer together than `minDist` for cleaner, cheaper colliders. */
export function simplifyStroke(points: Vec[], minDist = 7): Vec[] {
  if (points.length <= 2) return points.slice();
  const out: Vec[] = [points[0]!];
  for (let i = 1; i < points.length; i++) {
    const p = points[i]!;
    const last = out[out.length - 1]!;
    if (Math.hypot(p.x - last.x, p.y - last.y) >= minDist) out.push(p);
  }
  const lastPoint = points[points.length - 1]!;
  const lastKept = out[out.length - 1]!;
  if (lastKept !== lastPoint && Math.hypot(lastPoint.x - lastKept.x, lastPoint.y - lastKept.y) > 2) {
    out.push(lastPoint);
  }
  return out;
}

/** Convert a stroke into capsule colliders. */
export function strokeToSegments(points: Vec[], halfWidth = 7): Segment[] {
  const segs: Segment[] = [];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!;
    const b = points[i]!;
    segs.push({ ax: a.x, ay: a.y, bx: b.x, by: b.y, halfWidth });
  }
  return segs;
}

/**
 * Star rating from ink used. Fewer ink = more stars, matching the reference's
 * "collect three stars when you complete the level with minimum ink" rule.
 */
export function starsFor(inkUsed: number, threeStarInk: number, twoStarInk: number): StarCount {
  if (inkUsed <= threeStarInk) return 3;
  if (inkUsed <= twoStarInk) return 2;
  return 1;
}

/** Fraction of the level's ink budget that a given usage represents (0..1+). */
export function inkFraction(inkUsed: number, budget: number): number {
  if (budget <= 0) return 1;
  return inkUsed / budget;
}
