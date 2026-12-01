import { describe, expect, it } from 'vitest';
import { GameSim } from '../src/game/sim';
import type { LevelDef } from '../src/game/types';

function makeLevel(over: Partial<LevelDef> = {}): LevelDef {
  return {
    id: 1,
    timer: 6,
    ink: 1000,
    threeStarInk: 400,
    twoStarInk: 700,
    dog: { x: 360, y: 1016 },
    terrain: [
      [
        { x: 0, y: 1050 },
        { x: 720, y: 1050 },
      ],
    ],
    hazards: [],
    ...over,
  };
}

function advance(sim: GameSim, seconds: number): void {
  const steps = Math.round(seconds * 60);
  for (let i = 0; i < steps; i++) sim.update(1 / 60);
}

function drawBarrier(sim: GameSim, y: number, x1: number, x2: number): void {
  sim.startStroke({ x: x1, y });
  for (let x = x1 + 10; x <= x2; x += 10) sim.moveStroke({ x, y });
  sim.moveStroke({ x: x2, y });
  sim.endStroke();
}

describe('GameSim win condition', () => {
  it('clears the level when the timer expires unharmed', () => {
    const sim = new GameSim(makeLevel({ timer: 3 }));
    advance(sim, 3.2);
    expect(sim.outcome).toBe('won');
  });

  it('awards three stars when no ink was used', () => {
    const sim = new GameSim(makeLevel({ timer: 2 }));
    advance(sim, 2.2);
    expect(sim.outcome).toBe('won');
    expect(sim.stars).toBe(3);
    expect(sim.inkUsed).toBe(0);
  });

  it('does not advance the timer once resolved', () => {
    const sim = new GameSim(makeLevel({ timer: 1 }));
    advance(sim, 2);
    const remaining = sim.timeLeft;
    advance(sim, 5);
    expect(sim.timeLeft).toBe(remaining);
  });
});

describe('GameSim loss condition', () => {
  it('fails when a bee reaches the pet', () => {
    const sim = new GameSim(
      makeLevel({
        timer: 8,
        hazards: [{ type: 'hive', x: 360, y: 300, every: 0.7, speed: 170, firstDelay: 0.2 }],
      }),
    );
    advance(sim, 6);
    expect(sim.outcome).toBe('lost');
  });

  it('fails immediately when a spike zone covers the pet', () => {
    const sim = new GameSim(
      makeLevel({ hazards: [{ type: 'spikes', x: 330, y: 1000, w: 60, h: 40 }] }),
    );
    sim.update(1 / 60);
    expect(sim.outcome).toBe('lost');
  });
});

describe('ink barrier', () => {
  it('blocks bees so the level can be won', () => {
    const sim = new GameSim(
      makeLevel({
        timer: 8,
        hazards: [{ type: 'hive', x: 360, y: 300, every: 0.7, speed: 150, firstDelay: 0.2 }],
      }),
    );
    drawBarrier(sim, 900, 120, 600);
    advance(sim, 8.2);
    expect(sim.outcome).toBe('won');
    expect(sim.stars).toBeGreaterThanOrEqual(1);
  });

  it('lets hazards through when the line has a gap above the pet', () => {
    const sim = new GameSim(
      makeLevel({
        timer: 8,
        hazards: [{ type: 'hive', x: 360, y: 300, every: 0.7, speed: 150, firstDelay: 0.2 }],
      }),
    );
    // deliberately offset barrier
    drawBarrier(sim, 900, 0, 120);
    advance(sim, 8.2);
    expect(sim.outcome).toBe('lost');
  });

  it('never spends more ink than the level allows', () => {
    const sim = new GameSim(makeLevel({ ink: 300 }));
    sim.startStroke({ x: 0, y: 900 });
    for (let x = 10; x <= 700; x += 10) sim.moveStroke({ x, y: 900 });
    sim.endStroke();
    expect(sim.inkUsed).toBeLessThanOrEqual(300.0001);
    expect(sim.remainingInk).toBeGreaterThanOrEqual(0);
  });

  it('ignores a second stroke once a line is committed', () => {
    const sim = new GameSim(makeLevel());
    drawBarrier(sim, 900, 100, 200);
    const usedAfterFirst = sim.inkUsed;
    sim.startStroke({ x: 100, y: 800 });
    sim.moveStroke({ x: 300, y: 800 });
    sim.endStroke();
    expect(sim.inkUsed).toBeCloseTo(usedAfterFirst);
  });

  it('discards a tap too short to be a line', () => {
    const sim = new GameSim(makeLevel());
    sim.startStroke({ x: 100, y: 900 });
    sim.moveStroke({ x: 102, y: 900 });
    sim.endStroke();
    expect(sim.inkUsed).toBe(0);
    expect(sim.inkSegments).toHaveLength(0);
  });
});

describe('hints', () => {
  it('only offers a hint before drawing', () => {
    const sim = new GameSim(makeLevel({ hint: { a: { x: 100, y: 900 }, b: { x: 600, y: 900 } } }));
    expect(sim.hintAvailable()).toBe(true);
    drawBarrier(sim, 900, 100, 600);
    expect(sim.hintAvailable()).toBe(false);
  });

  it('spends ink and adds a barrier when used', () => {
    const sim = new GameSim(
      makeLevel({ hint: { a: { x: 100, y: 900 }, b: { x: 600, y: 900 } }, hintCost: 200 }),
    );
    expect(sim.applyHint()).toBe(true);
    expect(sim.inkUsed).toBe(200);
    expect(sim.inkSegments.length).toBeGreaterThan(0);
  });
});

describe('determinism and cleanup', () => {
  it('produces identical worlds for the same seed', () => {
    const build = (): GameSim =>
      new GameSim(
        makeLevel({
          hazards: [
            { type: 'hive', x: 200, y: 260, every: 0.8, speed: 130 },
            { type: 'dropper', x: 500, y: 180, every: 1.4, kind: 'ball' },
          ],
        }),
        42,
      );
    const a = build();
    const b = build();
    for (let i = 0; i < 180; i++) {
      a.update(1 / 60);
      b.update(1 / 60);
    }
    expect(a.bodies.map((x) => [x.kind, Math.round(x.x), Math.round(x.y)])).toEqual(
      b.bodies.map((x) => [x.kind, Math.round(x.x), Math.round(x.y)]),
    );
  });

  it('caps the body count so long levels stay cheap', () => {
    const sim = new GameSim(
      makeLevel({
        timer: 20,
        hazards: [
          { type: 'fluid', x: 0, y: 200, w: 200, every: 0.05, kind: 'water' },
          { type: 'hive', x: 500, y: 200, every: 0.1, speed: 100 },
        ],
      }),
    );
    advance(sim, 6);
    expect(sim.bodies.length).toBeLessThanOrEqual(90);
  });
});
