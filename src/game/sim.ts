import { createBody, circlesOverlap, stepWorld, type Body, type Segment } from './physics';
import { Rng, clamp, type Vec } from './geometry';
import { clipStroke, simplifyStroke, starsFor, strokeLength, strokeToSegments } from './ink';
import type { StarCount } from './ink';
import { DOG_RADIUS, type HazardDef, type LevelDef } from './types';

export type Outcome = 'playing' | 'won' | 'lost';

export interface Blast {
  x: number;
  y: number;
  r: number;
  life: number;
  maxLife: number;
}

interface Spawner {
  def: Extract<HazardDef, { type: 'hive' | 'dropper' | 'fluid' }>;
  countdown: number;
}

const MAX_BODIES = 90;
const GRAVITY = 2100;

/**
 * The playable simulation for one level: hazards, ink barrier, pet physics,
 * timer and win/loss resolution. No rendering or DOM code, so it is fully
 * testable headlessly.
 */
export class GameSim {
  readonly def: LevelDef;
  readonly terrain: Segment[] = [];
  readonly inkSegments: Segment[] = [];
  bodies: Body[] = [];
  /** the pet is a live physics body: impacts can shove it into hazards */
  dog: Body;
  timeLeft: number;
  inkUsed = 0;
  outcome: Outcome = 'playing';
  stars: StarCount = 1;
  elapsed = 0;
  alarm = 0;
  liveStroke: Vec[] = [];
  drawing = false;
  blasts: Blast[] = [];
  /** set when a hint line is visible, for the renderer */
  hintVisible = false;

  private rng: Rng;
  private spawners: Spawner[] = [];
  private nextId = 1;
  private hintTimer = 0;

  constructor(def: LevelDef, seed = def.id * 7919 + 13) {
    this.def = def;
    this.rng = new Rng(seed);
    this.timeLeft = def.timer;
    this.dog = createBody({
      id: 0,
      kind: 'dog',
      x: def.dog.x,
      y: def.dog.y,
      r: DOG_RADIUS,
      invMass: 0.045,
      restitution: 0.02,
      friction: 0.7,
      gravityScale: 1,
      damping: 1.6,
    });
    this.buildTerrain();
    this.spawners = def.hazards
      .filter(
        (h): h is Extract<HazardDef, { type: 'hive' | 'dropper' | 'fluid' }> =>
          h.type === 'hive' || h.type === 'dropper' || h.type === 'fluid',
      )
      .map((h) => ({ def: h, countdown: 'firstDelay' in h ? (h.firstDelay ?? 0.5) : 0.5 }));
  }

  private buildTerrain(): void {
    this.terrain.length = 0;
    for (const poly of this.def.terrain) {
      for (let i = 1; i < poly.length; i++) {
        const a = poly[i - 1]!;
        const b = poly[i]!;
        this.terrain.push({ ax: a.x, ay: a.y, bx: b.x, by: b.y, halfWidth: 9 });
      }
    }
  }

  get remainingInk(): number {
    return Math.max(0, this.def.ink - this.inkUsed);
  }

  get inkRatio(): number {
    return clamp(this.inkUsed / this.def.ink, 0, 1);
  }

  get colliders(): Segment[] {
    return this.terrain.concat(this.inkSegments);
  }

  // ---------------------------------------------------------------- ink input

  startStroke(p: Vec): void {
    if (this.outcome !== 'playing' || this.remainingInk <= 1 || this.inkSegments.length > 0) return;
    this.drawing = true;
    this.liveStroke = [{ x: p.x, y: p.y }];
  }

  moveStroke(p: Vec): void {
    if (!this.drawing) return;
    const last = this.liveStroke[this.liveStroke.length - 1];
    if (last && Math.hypot(p.x - last.x, p.y - last.y) < 5) return;
    this.liveStroke.push({ x: p.x, y: p.y });
    const clipped = clipStroke(this.liveStroke, this.remainingInk);
    this.liveStroke = clipped.points;
    if (clipped.exhausted) this.drawing = false;
  }

  endStroke(): void {
    if (!this.drawing) return;
    this.drawing = false;
    const clipped = clipStroke(this.liveStroke, this.remainingInk);
    const points = simplifyStroke(clipped.points, 8);
    this.liveStroke = [];
    if (points.length < 2) return;
    const used = strokeLength(points);
    if (used < 4) return;
    this.inkUsed += used;
    this.inkSegments.push(...strokeToSegments(points, 7));
  }

  /** Hints are only offered before the player has committed a line. */
  hintAvailable(): boolean {
    return (
      Boolean(this.def.hint) &&
      this.outcome === 'playing' &&
      this.remainingInk >= 10 &&
      this.inkSegments.length === 0
    );
  }

  /** Reveal/consume the suggested line. Returns false when unavailable. */
  applyHint(): boolean {
    const hint = this.def.hint;
    if (!hint || !this.hintAvailable()) return false;
    this.inkUsed = Math.min(this.def.ink, this.inkUsed + (this.def.hintCost ?? 140));
    this.inkSegments.push(...strokeToSegments([hint.a, hint.b], 7));
    this.hintVisible = true;
    this.hintTimer = 1.6;
    return true;
  }

  // ------------------------------------------------------------------- update

  update(dt: number): void {
    if (this.outcome !== 'playing') return;
    this.elapsed += dt;
    if (this.hintTimer > 0) {
      this.hintTimer -= dt;
      if (this.hintTimer <= 0) this.hintVisible = false;
    }

    this.updateSpawners(dt);
    this.updateBeeSteering(dt);
    this.updateBlasts(dt);

    stepWorld([this.dog, ...this.bodies], this.colliders, dt, {
      gravity: GRAVITY,
      substeps: 3,
    });

    this.cullBodies();

    if (this.dog.y > 1500) {
      this.outcome = 'lost';
      return;
    }

    if (this.checkDogHit()) {
      this.outcome = 'lost';
      return;
    }

    this.timeLeft = Math.max(0, this.timeLeft - dt);
    if (this.timeLeft <= 0) {
      this.outcome = 'won';
      this.stars = starsFor(this.inkUsed, this.def.threeStarInk, this.def.twoStarInk);
    }
  }

  private updateSpawners(dt: number): void {
    for (const s of this.spawners) {
      s.countdown -= dt;
      if (s.def.type === 'fluid') {
        let guard = 0;
        while (s.countdown <= 0 && guard++ < 5) {
          this.spawnFluid(s.def);
          s.countdown += s.def.every;
        }
        continue;
      }
      if (s.countdown > 0) continue;
      if (this.bodies.length >= MAX_BODIES - 20) {
        s.countdown = 0.4;
        continue;
      }
      if (s.def.type === 'hive') {
        this.spawnBee(s.def.x, s.def.y, s.def.speed);
        s.countdown = s.def.every;
      } else {
        this.spawnDropper(s.def);
        s.countdown = s.def.every;
      }
    }
  }

  private spawnBee(x: number, y: number, speed: number): void {
    this.bodies.push(
      createBody({
        id: this.nextId++,
        kind: 'bee',
        x: x + this.rng.range(-18, 18),
        y: y + this.rng.range(-12, 12),
        vx: this.rng.range(-40, 40),
        vy: 80,
        r: 15,
        invMass: 0.35,
        restitution: 0.45,
        friction: 0.05,
        gravityScale: 0,
        speed,
      }),
    );
  }

  private spawnDropper(def: Extract<HazardDef, { type: 'dropper' }>): void {
    const isBomb = def.kind === 'bomb';
    this.bodies.push(
      createBody({
        id: this.nextId++,
        kind: def.kind,
        x: def.x + this.rng.range(-18, 18),
        y: def.y,
        vx: this.rng.range(-25, 25),
        r: def.r ?? (isBomb ? 19 : 21),
        invMass: isBomb ? 1.1 : 0.9,
        restitution: isBomb ? 0.26 : 0.42,
        friction: 0.12,
        gravityScale: 1,
      }),
    );
  }

  private spawnFluid(def: Extract<HazardDef, { type: 'fluid' }>): void {
    this.bodies.push(
      createBody({
        id: this.nextId++,
        kind: def.kind,
        x: def.x + this.rng.range(0, def.w),
        y: def.y,
        vx: this.rng.range(-20, 20),
        vy: 110,
        r: def.kind === 'lava' ? 11 : 9,
        invMass: 1,
        restitution: 0.02,
        friction: 0.6,
        gravityScale: 1,
      }),
    );
  }

  private updateBeeSteering(dt: number): void {
    for (const b of this.bodies) {
      if (b.kind !== 'bee' || !b.alive) continue;
      const speed = b.speed ?? 115;
      let dx = this.dog.x - b.x;
      let dy = this.dog.y - b.y;
      const d = Math.hypot(dx, dy) || 1;
      dx /= d;
      dy /= d;
      const wob = Math.sin(this.elapsed * 3.1 + b.id * 1.7) * 0.55;
      const ax = (dx - dy * wob) * speed;
      const ay = (dy + dx * wob) * speed;
      const blend = clamp(dt * 3.2, 0, 1);
      b.vx += (ax - b.vx) * blend;
      b.vy += (ay - b.vy) * blend;
    }
  }

  private spawnBlast(x: number, y: number, radius: number): void {
    this.blasts.push({ x, y, r: radius, life: 0.32, maxLife: 0.32 });
    for (const b of this.bodies) {
      if (!b.alive || b.kind === 'bee') continue;
      const dx = b.x - x;
      const dy = b.y - y;
      const d = Math.hypot(dx, dy);
      if (d > radius || d < 1e-3) continue;
      const force = (1 - d / radius) * 900;
      b.vx += (dx / d) * force;
      b.vy += (dy / d) * force;
    }
  }

  private updateBlasts(dt: number): void {
    for (const blast of this.blasts) blast.life -= dt;
    this.blasts = this.blasts.filter((b) => b.life > 0);

    for (const b of this.bodies) {
      if (b.kind !== 'bomb' || !b.alive) continue;
      const fast = Math.hypot(b.vx, b.vy) > 430 && b.age > 0.35;
      if (b.age >= 3.4 || fast) {
        b.alive = false;
        this.spawnBlast(b.x, b.y, 96);
      }
    }
  }

  private cullBodies(): void {
    const keep: Body[] = [];
    for (const b of this.bodies) {
      if (!b.alive) continue;
      if (b.y > 2100 || b.x < -400 || b.x > 1120) continue;
      keep.push(b);
    }
    this.bodies = keep;
    if (this.bodies.length > MAX_BODIES) this.bodies.length = MAX_BODIES;
  }

  private checkDogHit(): boolean {
    const dog = this.dog;
    let near = false;

    for (const b of this.bodies) {
      if (!b.alive) continue;
      const dx = b.x - dog.x;
      const dy = b.y - dog.y;
      if (dx * dx + dy * dy < 190 * 190) near = true;
      if (circlesOverlap(dog.x, dog.y, dog.r, b.x, b.y, b.r)) return true;
    }

    for (const blast of this.blasts) {
      const r = blast.r * (blast.life / blast.maxLife);
      if (circlesOverlap(dog.x, dog.y, dog.r, blast.x, blast.y, r)) return true;
    }

    for (const h of this.def.hazards) {
      if (h.type !== 'spikes') continue;
      const cx = clamp(dog.x, h.x, h.x + h.w);
      const cy = clamp(dog.y, h.y, h.y + h.h);
      const dx = dog.x - cx;
      const dy = dog.y - cy;
      if (dx * dx + dy * dy <= dog.r * dog.r) return true;
    }

    this.alarm = near ? 1 : Math.max(0, this.alarm - 0.02);
    return false;
  }

  previewStars(): StarCount {
    return starsFor(this.inkUsed, this.def.threeStarInk, this.def.twoStarInk);
  }
}
