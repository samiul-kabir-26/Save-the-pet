import type { Progress } from './types';
import { LEVEL_COUNT } from './levels';

const KEY = 'save-the-pets/progress/v1';

const DEFAULT: Progress = { unlocked: 1, stars: {}, muted: false };

export function loadProgress(): Progress {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULT, stars: {} };
    const parsed = JSON.parse(raw) as Partial<Progress>;
    const stars: Record<number, number> = {};
    if (parsed.stars && typeof parsed.stars === 'object') {
      for (const [k, v] of Object.entries(parsed.stars)) {
        const id = Number(k);
        const value = Number(v);
        if (Number.isInteger(id) && value >= 0 && value <= 3) stars[id] = value;
      }
    }
    return {
      unlocked: Math.min(LEVEL_COUNT, Math.max(1, Number(parsed.unlocked) || 1)),
      stars,
      muted: Boolean(parsed.muted),
    };
  } catch {
    return { ...DEFAULT, stars: {} };
  }
}

export function saveProgress(p: Progress): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    // private mode / quota: progression is best-effort, gameplay must not break
  }
}

/** Record a completed level, keeping the best star count. */
export function recordCompletion(p: Progress, levelId: number, stars: number): Progress {
  const next: Progress = {
    unlocked: p.unlocked,
    stars: { ...p.stars },
    muted: p.muted,
  };
  const best = next.stars[levelId] ?? 0;
  if (stars > best) next.stars[levelId] = stars;
  if (levelId + 1 <= LEVEL_COUNT) {
    next.unlocked = Math.max(next.unlocked, levelId + 1);
  }
  return next;
}

export function totalStars(p: Progress): number {
  let total = 0;
  for (const v of Object.values(p.stars)) total += v;
  return total;
}
