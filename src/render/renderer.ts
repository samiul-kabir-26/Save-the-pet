import type { GameSim } from '../game/sim';
import type { GameState } from '../game/types';
import { DOG_RADIUS, WORLD_HEIGHT, WORLD_WIDTH } from '../game/types';
import type { Vec } from '../game/geometry';

export interface View {
  state: GameState;
  /** wall-clock seconds, used for ambient animation */
  t: number;
  sim: GameSim | null;
  pointer: Vec | null;
}

const SKY_TOP = '#8fd3f4';
const SKY_BOTTOM = '#e8f7ff';
const GRASS = '#5cba54';
const GRASS_DARK = '#3f8f3a';
const SOIL = '#9a6b47';
const SOIL_DARK = '#7a5236';
const INK = '#2f3b5c';

export class Renderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private dpr = 1;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Canvas 2D is not available');
    this.ctx = ctx;
  }

  resize(): void {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    this.canvas.width = Math.round(WORLD_WIDTH * this.dpr);
    this.canvas.height = Math.round(WORLD_HEIGHT * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.ctx.imageSmoothingEnabled = true;
  }

  draw(view: View): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.clearRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    this.drawSky(view.t);
    if (view.sim) {
      this.drawTerrain(view.sim);
      this.drawSpikes(view.sim);
      this.drawHives(view.sim, view.t);
      this.drawInk(view.sim);
      this.drawBodies(view.sim, view.t);
      this.drawDog(view.sim, view.t);
      this.drawBlasts(view.sim);
      if (view.sim.drawing) this.drawLiveStroke(view.sim);
      this.drawCursor(view.pointer);
    }

    if (view.state === 'LEVEL_FAILED') {
      ctx.fillStyle = 'rgba(120, 20, 30, 0.16)';
      ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    }
    ctx.restore();
  }

  // ------------------------------------------------------------------ scenery

  private drawSky(t: number): void {
    const ctx = this.ctx;
    const g = ctx.createLinearGradient(0, 0, 0, WORLD_HEIGHT);
    g.addColorStop(0, SKY_TOP);
    g.addColorStop(0.75, SKY_BOTTOM);
    g.addColorStop(1, '#cdebd6');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    // sun
    ctx.fillStyle = 'rgba(255, 232, 150, 0.85)';
    ctx.beginPath();
    ctx.arc(596, 150, 62, 0, Math.PI * 2);
    ctx.fill();

    // drifting clouds
    for (let i = 0; i < 3; i++) {
      const x = ((i * 260 + t * (9 + i * 3)) % (WORLD_WIDTH + 320)) - 160;
      const y = 190 + i * 96;
      this.cloud(x, y, 1 - i * 0.18);
    }

    // distant hills
    ctx.fillStyle = 'rgba(126, 196, 152, 0.55)';
    ctx.beginPath();
    ctx.moveTo(0, 900);
    ctx.quadraticCurveTo(180, 760, 360, 890);
    ctx.quadraticCurveTo(560, 1010, 720, 850);
    ctx.lineTo(720, 1280);
    ctx.lineTo(0, 1280);
    ctx.closePath();
    ctx.fill();
  }

  private cloud(x: number, y: number, scale: number): void {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    const r = 46 * scale;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.arc(x + r * 0.9, y + r * 0.12, r * 0.78, 0, Math.PI * 2);
    ctx.arc(x - r * 0.9, y + r * 0.16, r * 0.66, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawTerrain(sim: GameSim): void {
    const ctx = this.ctx;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (const polyline of sim.def.terrain) {
      if (polyline.length < 2) continue;
      ctx.strokeStyle = SOIL;
      ctx.lineWidth = 26;
      this.path(polyline);
      ctx.stroke();

      ctx.strokeStyle = SOIL_DARK;
      ctx.lineWidth = 26;
      ctx.save();
      ctx.globalAlpha = 0.25;
      this.path(polyline);
      ctx.stroke();
      ctx.restore();

      ctx.strokeStyle = GRASS;
      ctx.lineWidth = 15;
      this.path(polyline);
      ctx.stroke();

      ctx.strokeStyle = GRASS_DARK;
      ctx.lineWidth = 4;
      this.path(polyline);
      ctx.stroke();
    }
  }

  private path(points: Vec[]): void {
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.moveTo(points[0]!.x, points[0]!.y);
    for (let i = 1; i < points.length; i++) ctx.lineTo(points[i]!.x, points[i]!.y);
  }

  private drawSpikes(sim: GameSim): void {
    const ctx = this.ctx;
    for (const h of sim.def.hazards) {
      if (h.type !== 'spikes') continue;
      const count = Math.max(2, Math.floor(h.w / 34));
      const step = h.w / count;
      for (let i = 0; i < count; i++) {
        const x = h.x + i * step;
        ctx.beginPath();
        ctx.moveTo(x, h.y + h.h);
        ctx.lineTo(x + step / 2, h.y);
        ctx.lineTo(x + step, h.y + h.h);
        ctx.closePath();
        ctx.fillStyle = '#b9c2cc';
        ctx.fill();
        ctx.strokeStyle = '#7d8895';
        ctx.lineWidth = 3;
        ctx.stroke();
      }
    }
  }

  private drawHives(sim: GameSim, t: number): void {
    const ctx = this.ctx;
    for (const h of sim.def.hazards) {
      if (h.type !== 'hive') continue;
      const swing = Math.sin(t * 1.3 + h.x * 0.01) * 0.06;
      ctx.save();
      ctx.translate(h.x, h.y);
      ctx.rotate(swing);

      // branch
      ctx.strokeStyle = '#6b4a30';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(-70, -86);
      ctx.quadraticCurveTo(0, -104, 70, -88);
      ctx.stroke();

      // hanging string
      ctx.strokeStyle = '#8a6a4a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, -96);
      ctx.lineTo(0, -24);
      ctx.stroke();

      // hive body
      for (let i = 0; i < 3; i++) {
        const w = 34 - i * 5;
        ctx.beginPath();
        ctx.ellipse(0, -6 + i * 15, w, 12, 0, 0, Math.PI * 2);
        ctx.fillStyle = i % 2 === 0 ? '#f2b134' : '#e59f22';
        ctx.fill();
        ctx.strokeStyle = '#b9761a';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(0, 34, 9, 0, Math.PI * 2);
      ctx.fillStyle = '#7a4a12';
      ctx.fill();
      ctx.restore();
    }
  }

  private drawInk(sim: GameSim): void {
    const ctx = this.ctx;
    if (sim.inkSegments.length === 0) return;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 14;
    ctx.shadowColor = 'rgba(20, 28, 50, 0.28)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 4;
    ctx.beginPath();
    const segs = sim.inkSegments;
    ctx.moveTo(segs[0]!.ax, segs[0]!.ay);
    for (const s of segs) ctx.lineTo(s.bx, s.by);
    ctx.stroke();
    ctx.restore();

    // glossy highlight
    ctx.save();
    ctx.globalAlpha = 0.25;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(segs[0]!.ax, segs[0]!.ay - 3);
    for (const s of segs) ctx.lineTo(s.bx, s.by - 3);
    ctx.stroke();
    ctx.restore();
  }

  private drawLiveStroke(sim: GameSim): void {
    const pts = sim.liveStroke;
    if (pts.length < 2) return;
    const ctx = this.ctx;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = INK;
    ctx.globalAlpha = 0.9;
    ctx.lineWidth = 14;
    this.path(pts);
    ctx.stroke();
    ctx.restore();
  }

  private drawBodies(sim: GameSim, t: number): void {
    const ctx = this.ctx;
    for (const b of sim.bodies) {
      if (!b.alive) continue;
      switch (b.kind) {
        case 'bee':
          this.bee(b.x, b.y, b.r, t, b.id);
          break;
        case 'ball':
          this.thornBall(b.x, b.y, b.r);
          break;
        case 'bomb':
          this.bomb(b.x, b.y, b.r, b.age);
          break;
        case 'water':
          ctx.fillStyle = 'rgba(86, 176, 232, 0.85)';
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
          ctx.fill();
          break;
        case 'lava':
          ctx.fillStyle = '#f0621e';
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(255, 220, 90, 0.7)';
          ctx.beginPath();
          ctx.arc(b.x - b.r * 0.25, b.y - b.r * 0.25, b.r * 0.35, 0, Math.PI * 2);
          ctx.fill();
          break;
      }
    }
  }

  private bee(x: number, y: number, r: number, t: number, seed: number): void {
    const ctx = this.ctx;
    const flap = Math.sin(t * 26 + seed) * 0.5 + 0.5;
    ctx.save();
    ctx.translate(x, y);

    // wings
    ctx.fillStyle = `rgba(235, 248, 255, ${0.55 + flap * 0.3})`;
    ctx.beginPath();
    ctx.ellipse(-r * 0.45, -r * 0.85, r * 0.62, r * 0.42, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(r * 0.5, -r * 0.8, r * 0.58, r * 0.4, 0.5, 0, Math.PI * 2);
    ctx.fill();

    // body
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.ellipse(0, 0, r, r * 0.78, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, 0, r, r * 0.78, 0, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = '#2b2b2b';
    ctx.fillRect(-r * 0.15, -r, r * 0.3, r * 2);
    ctx.fillRect(r * 0.42, -r, r * 0.24, r * 2);
    ctx.restore();

    // eye + stinger
    ctx.fillStyle = '#1f1f1f';
    ctx.beginPath();
    ctx.arc(-r * 0.45, -r * 0.22, r * 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4a3520';
    ctx.beginPath();
    ctx.moveTo(r * 0.9, 0);
    ctx.lineTo(r * 1.35, r * 0.1);
    ctx.lineTo(r * 0.9, r * 0.2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private thornBall(x: number, y: number, r: number): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#6a7b52';
    const spikes = 11;
    ctx.beginPath();
    for (let i = 0; i < spikes; i++) {
      const a = (i / spikes) * Math.PI * 2;
      const a2 = ((i + 0.5) / spikes) * Math.PI * 2;
      ctx.lineTo(Math.cos(a) * r * 1.18, Math.sin(a) * r * 1.18);
      ctx.lineTo(Math.cos(a2) * r * 0.86, Math.sin(a2) * r * 0.86);
    }
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.8, 0, Math.PI * 2);
    ctx.fillStyle = '#4f6139';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-r * 0.28, -r * 0.3, r * 0.22, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fill();
    ctx.restore();
  }

  private bomb(x: number, y: number, r: number, age: number): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = '#33383f';
    ctx.fill();
    ctx.strokeStyle = '#1c2026';
    ctx.lineWidth = 3;
    ctx.stroke();

    // fuse spark, blinks faster as the fuse burns
    const blink = Math.sin(age * (14 + age * 4)) > 0;
    ctx.strokeStyle = '#c7a06a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(r * 0.2, -r);
    ctx.quadraticCurveTo(r * 0.85, -r * 1.6, r * 0.55, -r * 2.0);
    ctx.stroke();
    if (blink) {
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.arc(r * 0.55, -r * 2.05, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawDog(sim: GameSim, t: number): void {
    const ctx = this.ctx;
    const dog = sim.dog;
    const won = sim.outcome === 'won';
    const lost = sim.outcome === 'lost';

    const idle = Math.sin(t * 2.4) * 2.2;
    const hop = won ? Math.abs(Math.sin(t * 7)) * 16 : 0;
    const tilt = lost ? 0.55 : 0;
    const shake = !won && !lost && sim.alarm > 0 ? Math.sin(t * 40) * 2.2 : 0;

    ctx.save();
    ctx.translate(dog.x + shake, dog.y + idle - hop);
    ctx.rotate(tilt);

    // shadow
    ctx.save();
    ctx.rotate(-tilt);
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.beginPath();
    ctx.ellipse(0, DOG_RADIUS + 16, DOG_RADIUS * 1.1, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const r = DOG_RADIUS;

    // tail
    ctx.strokeStyle = '#c98a4b';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(r * 0.75, r * 0.15);
    ctx.quadraticCurveTo(r * 1.6, r * 0.1 + Math.sin(t * 9) * 6, r * 1.5, -r * 0.55);
    ctx.stroke();

    // body
    ctx.fillStyle = '#e8b06a';
    ctx.beginPath();
    ctx.ellipse(0, r * 0.28, r * 1.0, r * 0.86, 0, 0, Math.PI * 2);
    ctx.fill();

    // belly
    ctx.fillStyle = '#f7d9ae';
    ctx.beginPath();
    ctx.ellipse(0, r * 0.55, r * 0.56, r * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();

    // ears
    ctx.fillStyle = '#b8763d';
    ctx.beginPath();
    ctx.ellipse(-r * 0.78, -r * 0.55, r * 0.28, r * 0.46, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(r * 0.78, -r * 0.55, r * 0.28, r * 0.46, 0.4, 0, Math.PI * 2);
    ctx.fill();

    // head
    ctx.fillStyle = '#e8b06a';
    ctx.beginPath();
    ctx.arc(0, -r * 0.5, r * 0.78, 0, Math.PI * 2);
    ctx.fill();

    // muzzle
    ctx.fillStyle = '#f7d9ae';
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.28, r * 0.4, r * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();

    // eyes
    const paranoia = sim.alarm > 0 ? 1.25 : 1;
    ctx.fillStyle = '#2c2018';
    ctx.beginPath();
    ctx.ellipse(-r * 0.3, -r * 0.62, r * 0.11 * paranoia, r * 0.14 * paranoia, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(r * 0.3, -r * 0.62, r * 0.11 * paranoia, r * 0.14 * paranoia, 0, 0, Math.PI * 2);
    ctx.fill();

    // nose
    ctx.fillStyle = '#3d2a1c';
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.3, r * 0.13, r * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();

    // mouth: happy when winning, worried otherwise
    ctx.strokeStyle = '#3d2a1c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    if (won) {
      ctx.arc(0, -r * 0.2, r * 0.2, 0.15 * Math.PI, 0.85 * Math.PI);
    } else {
      ctx.moveTo(-r * 0.16, -r * 0.13);
      ctx.quadraticCurveTo(0, -r * 0.05, r * 0.16, -r * 0.13);
    }
    ctx.stroke();

    // cheeks
    ctx.fillStyle = 'rgba(240, 150, 150, 0.4)';
    ctx.beginPath();
    ctx.arc(-r * 0.55, -r * 0.3, r * 0.15, 0, Math.PI * 2);
    ctx.arc(r * 0.55, -r * 0.3, r * 0.15, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private drawBlasts(sim: GameSim): void {
    const ctx = this.ctx;
    for (const b of sim.blasts) {
      const k = b.life / b.maxLife;
      ctx.save();
      ctx.globalAlpha = k * 0.8;
      ctx.strokeStyle = '#ffb03a';
      ctx.lineWidth = 10 * k;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r * (1.15 - k * 0.35), 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = `rgba(255, 200, 80, ${k * 0.35})`;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawCursor(p: Vec | null): void {
    if (!p) return;
    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = '#2f3b5c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}
