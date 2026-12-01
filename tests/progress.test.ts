import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  loadProgress,
  recordCompletion,
  saveProgress,
  totalStars,
} from '../src/game/progress';
import type { Progress } from '../src/game/types';

class MemoryStorage {
  private data = new Map<string, string>();
  getItem(key: string): string | null {
    return this.data.has(key) ? this.data.get(key)! : null;
  }
  setItem(key: string, value: string): void {
    this.data.set(key, value);
  }
  removeItem(key: string): void {
    this.data.delete(key);
  }
  clear(): void {
    this.data.clear();
  }
  key(i: number): string | null {
    return Array.from(this.data.keys())[i] ?? null;
  }
  get length(): number {
    return this.data.size;
  }
}

const fresh = (): Progress => ({ unlocked: 1, stars: {}, muted: false });

beforeEach(() => {
  vi.stubGlobal('localStorage', new MemoryStorage());
});

describe('loadProgress', () => {
  it('returns a default save when nothing is stored', () => {
    expect(loadProgress()).toEqual({ unlocked: 1, stars: {}, muted: false });
  });

  it('round-trips a saved progress object', () => {
    const progress: Progress = { unlocked: 5, stars: { 1: 3, 2: 2 }, muted: true };
    saveProgress(progress);
    expect(loadProgress()).toEqual(progress);
  });

  it('recovers from corrupt data instead of throwing', () => {
    localStorage.setItem('save-the-pets/progress/v1', '{not json');
    expect(loadProgress().unlocked).toBe(1);
  });

  it('drops invalid star values', () => {
    localStorage.setItem(
      'save-the-pets/progress/v1',
      JSON.stringify({ unlocked: 3, stars: { 1: 5, 2: -1, 3: 2 }, muted: false }),
    );
    const loaded = loadProgress();
    expect(loaded.stars).toEqual({ 3: 2 });
  });

  it('clamps unlocked into the valid level range', () => {
    localStorage.setItem(
      'save-the-pets/progress/v1',
      JSON.stringify({ unlocked: 99999, stars: {}, muted: false }),
    );
    expect(loadProgress().unlocked).toBeLessThan(1000);
    expect(loadProgress().unlocked).toBeGreaterThan(0);
  });
});

describe('recordCompletion', () => {
  it('unlocks the next level and stores stars', () => {
    const next = recordCompletion(fresh(), 1, 2);
    expect(next.unlocked).toBe(2);
    expect(next.stars[1]).toBe(2);
  });

  it('keeps the best star count on replay', () => {
    const first = recordCompletion(fresh(), 1, 3);
    const second = recordCompletion(first, 1, 1);
    expect(second.stars[1]).toBe(3);
    expect(second.unlocked).toBe(2);
  });

  it('does not mutate the input progress', () => {
    const before = fresh();
    recordCompletion(before, 1, 3);
    expect(before).toEqual({ unlocked: 1, stars: {}, muted: false });
  });

  it('does not unlock past the last level', () => {
    const next = recordCompletion({ unlocked: 20, stars: {}, muted: false }, 20, 3);
    expect(next.unlocked).toBeLessThanOrEqual(20);
  });
});

describe('totalStars', () => {
  it('sums every earned star', () => {
    expect(totalStars({ unlocked: 3, stars: { 1: 3, 2: 2, 3: 1 }, muted: false })).toBe(6);
  });

  it('is zero for a fresh save', () => {
    expect(totalStars(fresh())).toBe(0);
  });
});
