import type { LevelDef } from './types';
import type { Vec } from './geometry';
import { DOG_RADIUS } from './types';

const GROUND = 1050;

const flat = (y = GROUND, x1 = 0, x2 = 720): Vec[] => [
  { x: x1, y },
  { x: x2, y },
];

/** Pet centre sitting on a surface at `y`. */
const pet = (x: number, y = GROUND): Vec => ({ x, y: y - DOG_RADIUS - 12 });

const roof = (y: number, x1: number, x2: number): { a: Vec; b: Vec } => ({
  a: { x: x1, y },
  b: { x: x2, y },
});

/**
 * 20 hand-authored levels following the reference's difficulty curve:
 * a single upward threat → multiple directions → new hazard types (rolling
 * hazards, bombs, fluids, spikes) → tighter ink budgets on mixed hazards.
 *
 * Layouts are original; the progression shape is modelled on the reference game.
 */
export const LEVELS: LevelDef[] = [
  {
    id: 1,
    timer: 10,
    ink: 1100,
    threeStarInk: 420,
    twoStarInk: 700,
    dog: pet(360),
    terrain: [flat()],
    hazards: [{ type: 'hive', x: 360, y: 300, every: 1.5, speed: 105 }],
    hint: roof(930, 190, 530),
    hintCost: 120,
  },
  {
    id: 2,
    timer: 10,
    ink: 1200,
    threeStarInk: 500,
    twoStarInk: 820,
    dog: pet(360),
    terrain: [flat()],
    hazards: [
      { type: 'hive', x: 180, y: 300, every: 1.6, speed: 110 },
      { type: 'hive', x: 540, y: 300, every: 1.6, speed: 110 },
    ],
    hint: roof(930, 120, 600),
    hintCost: 140,
  },
  {
    id: 3,
    timer: 10,
    ink: 1100,
    threeStarInk: 470,
    twoStarInk: 760,
    dog: pet(360),
    terrain: [
      [
        { x: 0, y: 940 },
        { x: 200, y: 940 },
        { x: 240, y: GROUND },
        { x: 480, y: GROUND },
        { x: 520, y: 940 },
        { x: 720, y: 940 },
      ],
    ],
    hazards: [{ type: 'hive', x: 360, y: 280, every: 1.35, speed: 118 }],
    hint: roof(930, 250, 470),
    hintCost: 120,
  },
  {
    id: 4,
    timer: 11,
    ink: 1250,
    threeStarInk: 540,
    twoStarInk: 860,
    dog: pet(360),
    terrain: [flat()],
    hazards: [
      { type: 'hive', x: 360, y: 290, every: 1.7, speed: 110 },
      { type: 'dropper', x: 130, y: 200, every: 1.9, kind: 'ball' },
    ],
    hint: roof(925, 90, 630),
    hintCost: 150,
  },
  {
    id: 5,
    timer: 10,
    ink: 1150,
    threeStarInk: 500,
    twoStarInk: 800,
    dog: pet(360),
    terrain: [
      [
        { x: 0, y: GROUND },
        { x: 300, y: GROUND },
        { x: 320, y: 900 },
        { x: 400, y: 900 },
        { x: 420, y: GROUND },
        { x: 720, y: GROUND },
      ],
    ],
    hazards: [
      { type: 'hive', x: 360, y: 240, every: 1.3, speed: 130 },
      { type: 'hive', x: 110, y: 360, every: 2.1, speed: 110 },
    ],
    hint: roof(860, 250, 470),
    hintCost: 130,
  },
  {
    id: 6,
    timer: 11,
    ink: 1200,
    threeStarInk: 520,
    twoStarInk: 830,
    dog: pet(360),
    terrain: [flat()],
    hazards: [
      { type: 'hive', x: 250, y: 260, every: 1.5, speed: 120 },
      { type: 'spikes', x: 0, y: 1030, w: 250, h: 30 },
      { type: 'spikes', x: 470, y: 1030, w: 250, h: 30 },
    ],
    hint: roof(930, 190, 530),
    hintCost: 130,
  },
  {
    id: 7,
    timer: 12,
    ink: 1300,
    threeStarInk: 560,
    twoStarInk: 900,
    dog: pet(360),
    terrain: [
      flat(),
      [
        { x: 180, y: 760 },
        { x: 540, y: 760 },
      ],
    ],
    hazards: [{ type: 'fluid', x: 200, y: 300, w: 320, every: 0.34, kind: 'water' }],
    hint: { a: { x: 200, y: 880 }, b: { x: 520, y: 880 } },
    hintCost: 140,
  },
  {
    id: 8,
    timer: 10,
    ink: 950,
    threeStarInk: 380,
    twoStarInk: 620,
    dog: pet(360),
    terrain: [flat()],
    hazards: [
      { type: 'hive', x: 200, y: 280, every: 1.25, speed: 125 },
      { type: 'hive', x: 520, y: 280, every: 1.25, speed: 125 },
    ],
    hint: roof(930, 200, 520),
    hintCost: 150,
  },
  {
    id: 9,
    timer: 12,
    ink: 1350,
    threeStarInk: 580,
    twoStarInk: 920,
    dog: pet(360),
    terrain: [flat()],
    hazards: [
      { type: 'dropper', x: 220, y: 180, every: 2.2, kind: 'bomb' },
      { type: 'dropper', x: 500, y: 180, every: 2.2, kind: 'bomb' },
      { type: 'hive', x: 360, y: 300, every: 2.0, speed: 110 },
    ],
    hint: roof(900, 150, 570),
    hintCost: 160,
  },
  {
    id: 10,
    timer: 12,
    ink: 1400,
    threeStarInk: 600,
    twoStarInk: 950,
    dog: pet(360),
    terrain: [
      flat(),
      [
        { x: 120, y: 820 },
        { x: 600, y: 820 },
      ],
    ],
    hazards: [{ type: 'fluid', x: 160, y: 280, w: 400, every: 0.5, kind: 'lava' }],
    hint: { a: { x: 140, y: 900 }, b: { x: 580, y: 900 } },
    hintCost: 160,
  },
  {
    id: 11,
    timer: 11,
    ink: 1200,
    threeStarInk: 500,
    twoStarInk: 820,
    dog: pet(360),
    terrain: [
      [
        { x: 0, y: 1120 },
        { x: 300, y: 1120 },
        { x: 320, y: 900 },
        { x: 400, y: 900 },
        { x: 420, y: 1120 },
        { x: 720, y: 1120 },
      ],
    ],
    hazards: [
      { type: 'hive', x: 360, y: 220, every: 1.45, speed: 125 },
      { type: 'fluid', x: 0, y: 260, w: 90, every: 0.6, kind: 'water' },
    ],
    hint: roof(860, 250, 470),
    hintCost: 130,
  },
  {
    id: 12,
    timer: 11,
    ink: 1300,
    threeStarInk: 540,
    twoStarInk: 880,
    dog: pet(360),
    terrain: [flat()],
    hazards: [
      { type: 'hive', x: 150, y: 250, every: 1.3, speed: 135 },
      { type: 'hive', x: 570, y: 250, every: 1.3, speed: 135 },
      { type: 'dropper', x: 360, y: 160, every: 2.4, kind: 'ball' },
    ],
    hint: roof(910, 110, 610),
    hintCost: 170,
  },
  {
    id: 13,
    timer: 12,
    ink: 1300,
    threeStarInk: 560,
    twoStarInk: 900,
    dog: pet(360),
    terrain: [flat()],
    hazards: [
      { type: 'spikes', x: 0, y: 1030, w: 200, h: 30 },
      { type: 'spikes', x: 520, y: 1030, w: 200, h: 30 },
      { type: 'hive', x: 360, y: 240, every: 1.25, speed: 130 },
      { type: 'dropper', x: 110, y: 190, every: 2.6, kind: 'ball' },
    ],
    hint: roof(920, 160, 560),
    hintCost: 170,
  },
  {
    id: 14,
    timer: 12,
    ink: 1400,
    threeStarInk: 600,
    twoStarInk: 960,
    dog: pet(360),
    terrain: [flat()],
    hazards: [
      { type: 'hive', x: 140, y: 220, every: 1.5, speed: 130 },
      { type: 'hive', x: 360, y: 180, every: 1.7, speed: 125 },
      { type: 'hive', x: 580, y: 220, every: 1.5, speed: 130 },
    ],
    hint: roof(900, 90, 630),
    hintCost: 180,
  },
  {
    id: 15,
    timer: 13,
    ink: 1450,
    threeStarInk: 620,
    twoStarInk: 1000,
    dog: pet(360),
    terrain: [
      flat(),
      [
        { x: 100, y: 800 },
        { x: 620, y: 800 },
      ],
    ],
    hazards: [
      { type: 'fluid', x: 120, y: 240, w: 480, every: 0.45, kind: 'lava' },
      { type: 'dropper', x: 640, y: 150, every: 2.3, kind: 'ball' },
    ],
    hint: { a: { x: 120, y: 880 }, b: { x: 600, y: 880 } },
    hintCost: 180,
  },
  {
    id: 16,
    timer: 10,
    ink: 900,
    threeStarInk: 350,
    twoStarInk: 580,
    dog: pet(360),
    terrain: [flat()],
    hazards: [
      { type: 'hive', x: 360, y: 240, every: 0.95, speed: 150 },
      { type: 'dropper', x: 640, y: 220, every: 2.0, kind: 'ball' },
    ],
    hint: roof(940, 230, 490),
    hintCost: 150,
  },
  {
    id: 17,
    timer: 13,
    ink: 1450,
    threeStarInk: 620,
    twoStarInk: 1000,
    dog: pet(360),
    terrain: [
      [
        { x: 0, y: 1150 },
        { x: 280, y: 1150 },
        { x: 300, y: 880 },
        { x: 420, y: 880 },
        { x: 440, y: 1150 },
        { x: 720, y: 1150 },
      ],
    ],
    hazards: [
      { type: 'dropper', x: 200, y: 150, every: 1.8, kind: 'bomb' },
      { type: 'dropper', x: 520, y: 150, every: 1.8, kind: 'bomb' },
      { type: 'fluid', x: 0, y: 300, w: 100, every: 0.5, kind: 'water' },
      { type: 'fluid', x: 620, y: 300, w: 100, every: 0.5, kind: 'water' },
    ],
    hint: roof(840, 250, 470),
    hintCost: 190,
  },
  {
    id: 18,
    timer: 12,
    ink: 1350,
    threeStarInk: 580,
    twoStarInk: 930,
    dog: pet(360),
    terrain: [flat()],
    hazards: [
      { type: 'spikes', x: 0, y: 1030, w: 170, h: 30 },
      { type: 'spikes', x: 550, y: 1030, w: 170, h: 30 },
      { type: 'dropper', x: 220, y: 170, every: 1.9, kind: 'ball' },
      { type: 'dropper', x: 500, y: 170, every: 1.9, kind: 'ball' },
      { type: 'hive', x: 360, y: 260, every: 1.4, speed: 135 },
    ],
    hint: roof(910, 140, 580),
    hintCost: 190,
  },
  {
    id: 19,
    timer: 13,
    ink: 1500,
    threeStarInk: 650,
    twoStarInk: 1050,
    dog: pet(360),
    terrain: [flat()],
    hazards: [
      { type: 'hive', x: 180, y: 230, every: 1.4, speed: 135 },
      { type: 'hive', x: 540, y: 230, every: 1.4, speed: 135 },
      { type: 'fluid', x: 250, y: 200, w: 220, every: 0.55, kind: 'water' },
      { type: 'dropper', x: 640, y: 200, every: 2.5, kind: 'ball' },
    ],
    hint: roof(895, 80, 640),
    hintCost: 200,
  },
  {
    id: 20,
    timer: 14,
    ink: 1550,
    threeStarInk: 680,
    twoStarInk: 1100,
    dog: pet(360),
    terrain: [
      [
        { x: 0, y: 1080 },
        { x: 260, y: 1080 },
        { x: 300, y: 900 },
        { x: 420, y: 900 },
        { x: 460, y: 1080 },
        { x: 720, y: 1080 },
      ],
    ],
    hazards: [
      { type: 'hive', x: 160, y: 210, every: 1.35, speed: 140 },
      { type: 'hive', x: 560, y: 210, every: 1.35, speed: 140 },
      { type: 'dropper', x: 360, y: 140, every: 2.2, kind: 'bomb' },
      { type: 'fluid', x: 0, y: 260, w: 120, every: 0.45, kind: 'lava' },
      { type: 'spikes', x: 60, y: 1060, w: 150, h: 30 },
      { type: 'spikes', x: 510, y: 1060, w: 150, h: 30 },
    ],
    hint: roof(860, 240, 480),
    hintCost: 210,
  },
];

export function getLevel(id: number): LevelDef {
  const found = LEVELS.find((l) => l.id === id);
  return found ?? LEVELS[0]!;
}

export const LEVEL_COUNT = LEVELS.length;
