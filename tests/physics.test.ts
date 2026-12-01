import { describe, expect, it } from 'vitest';
import { circlesOverlap, createBody, stepWorld, type Body, type Segment } from '../src/game/physics';

const ground: Segment = { ax: 0, ay: 500, bx: 720, by: 500, halfWidth: 9 };

function run(bodies: Body[], dt: number, seconds: number): void {
  const steps = Math.round(seconds / dt);
  for (let i = 0; i < steps; i++) stepWorld(bodies, [ground], dt, { gravity: 2100, substeps: 3 });
}

describe('stepWorld', () => {
  it('settles a falling body on top of a static segment', () => {
    const body = createBody({ x: 360, y: 200, r: 20, restitution: 0.2, friction: 0.5 });
    run([body], 1 / 60, 3);

    // centre must rest at segment y minus (radius + stroke half width)
    expect(body.y).toBeCloseTo(500 - 20 - 9, 0);
    expect(body.y).toBeLessThan(480);
  });

  it('keeps a fast body from tunnelling through a thin barrier', () => {
    const barrier: Segment = { ax: 0, ay: 400, bx: 720, by: 400, halfWidth: 4 };
    const body = createBody({ x: 360, y: 350, r: 10, vy: 1800, gravityScale: 1 });

    for (let i = 0; i < 30; i++) stepWorld([body], [barrier], 1 / 60, { gravity: 2100, substeps: 3 });

    expect(body.y).toBeLessThan(400);
  });

  it('reflects a body off a vertical wall it moves into', () => {
    const wall: Segment = { ax: 400, ay: 0, bx: 400, by: 1000, halfWidth: 5 };
    const body = createBody({ x: 300, y: 500, r: 12, vx: 900, gravityScale: 0, restitution: 0.5 });

    for (let i = 0; i < 40; i++) stepWorld([body], [wall], 1 / 60, { gravity: 0, substeps: 3 });

    expect(body.x).toBeLessThan(400);
    expect(body.vx).toBeLessThan(0);
  });

  it('is deterministic for identical inputs', () => {
    const make = (): Body[] => [
      createBody({ id: 1, x: 350, y: 100, vx: 30, r: 15 }),
      createBody({ id: 2, x: 370, y: 60, vx: -20, r: 15 }),
    ];
    const a = make();
    const b = make();
    for (let i = 0; i < 120; i++) {
      stepWorld(a, [ground], 1 / 60, { gravity: 2100, substeps: 3 });
      stepWorld(b, [ground], 1 / 60, { gravity: 2100, substeps: 3 });
    }
    expect(a.map((x) => [x.x, x.y])).toEqual(b.map((x) => [x.x, x.y]));
  });

  it('separates two overlapping circles', () => {
    const a = createBody({ x: 100, y: 100, r: 20, gravityScale: 0, restitution: 0 });
    const b = createBody({ x: 110, y: 100, r: 20, gravityScale: 0, restitution: 0 });

    stepWorld([a, b], [], 1 / 60, { gravity: 0, bodyCollisions: true });

    const distance = Math.hypot(b.x - a.x, b.y - a.y);
    expect(distance).toBeGreaterThanOrEqual(39.5);
  });
});

describe('circlesOverlap', () => {
  it('detects touching circles', () => {
    expect(circlesOverlap(0, 0, 10, 15, 0, 10)).toBe(true);
    expect(circlesOverlap(0, 0, 10, 25, 0, 10)).toBe(false);
  });
});
