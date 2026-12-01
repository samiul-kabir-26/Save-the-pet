import { describe, expect, it } from 'vitest';
import {
  clipStroke,
  simplifyStroke,
  starsFor,
  strokeLength,
  strokeToSegments,
} from '../src/game/ink';

const line = (x1: number, x2: number, y = 0) => [
  { x: x1, y },
  { x: x2, y },
];

describe('clipStroke', () => {
  it('keeps a stroke that fits within budget unchanged', () => {
    const result = clipStroke(line(0, 100), 200);
    expect(result.used).toBeCloseTo(100);
    expect(result.exhausted).toBe(false);
    expect(result.points).toHaveLength(2);
  });

  it('truncates a stroke that exceeds the budget', () => {
    const result = clipStroke(line(0, 300), 120);
    expect(result.exhausted).toBe(true);
    expect(result.used).toBeCloseTo(120);
    expect(strokeLength(result.points)).toBeCloseTo(120, 5);
    expect(result.points.at(-1)!.x).toBeCloseTo(120, 5);
  });

  it('never returns more ink than the budget across many segments', () => {
    const zigzag = [
      { x: 0, y: 0 },
      { x: 40, y: 40 },
      { x: 80, y: 0 },
      { x: 120, y: 40 },
    ];
    const result = clipStroke(zigzag, 70);
    expect(strokeLength(result.points)).toBeLessThanOrEqual(70.0001);
    expect(result.exhausted).toBe(true);
  });

  it('handles a zero budget and empty input safely', () => {
    expect(clipStroke(line(0, 50), 0).used).toBe(0);
    expect(clipStroke([], 50).points).toEqual([]);
  });
});

describe('starsFor', () => {
  it('awards three stars for the tightest line', () => {
    expect(starsFor(100, 200, 400)).toBe(3);
    expect(starsFor(200, 200, 400)).toBe(3);
  });

  it('steps down through two and one star', () => {
    expect(starsFor(201, 200, 400)).toBe(2);
    expect(starsFor(400, 200, 400)).toBe(2);
    expect(starsFor(401, 200, 400)).toBe(1);
  });
});

describe('stroke helpers', () => {
  it('converts a stroke to one capsule per segment', () => {
    const segs = strokeToSegments(
      [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
        { x: 20, y: 0 },
      ],
      7,
    );
    expect(segs).toHaveLength(2);
    expect(segs[0]!.halfWidth).toBe(7);
  });

  it('drops redundant points but keeps the endpoints', () => {
    const points = [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 2, y: 0 },
      { x: 50, y: 0 },
    ];
    const simplified = simplifyStroke(points, 7);
    expect(simplified[0]).toEqual({ x: 0, y: 0 });
    expect(simplified.at(-1)).toEqual({ x: 50, y: 0 });
    expect(simplified.length).toBeLessThan(points.length);
  });
});
