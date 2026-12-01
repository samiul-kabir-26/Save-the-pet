import type { Vec } from './geometry';

export type HazardDef =
  | { type: 'hive'; x: number; y: number; every: number; speed: number; firstDelay?: number }
  | {
      type: 'dropper';
      x: number;
      y: number;
      every: number;
      kind: 'ball' | 'bomb';
      r?: number;
      firstDelay?: number;
    }
  | { type: 'spikes'; x: number; y: number; w: number; h: number }
  | { type: 'fluid'; x: number; y: number; w: number; every: number; kind: 'water' | 'lava' };

export interface LevelDef {
  id: number;
  /** seconds the pet must survive */
  timer: number;
  /** total drawable ink, in world units of stroke length */
  ink: number;
  /** ink usage at or below this earns 3 stars / 2 stars */
  threeStarInk: number;
  twoStarInk: number;
  dog: Vec;
  /** static terrain polylines (solid ground) */
  terrain: Vec[][];
  hazards: HazardDef[];
  /** suggested glue line shown by the hint button */
  hint?: { a: Vec; b: Vec };
  /** how much ink the hint consumes */
  hintCost?: number;
}

export type GameState =
  | 'INITIALIZING'
  | 'MAIN_MENU'
  | 'LEVEL_SELECT'
  | 'LEVEL_START'
  | 'PLAYING'
  | 'PAUSED'
  | 'LEVEL_COMPLETED'
  | 'LEVEL_FAILED'
  | 'GAME_COMPLETED';

export interface Progress {
  unlocked: number;
  stars: Record<number, number>;
  muted: boolean;
}

export const WORLD_WIDTH = 720;
export const WORLD_HEIGHT = 1280;
export const DOG_RADIUS = 22;
