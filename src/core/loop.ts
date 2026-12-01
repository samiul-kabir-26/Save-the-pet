/**
 * Fixed-timestep driver. Gameplay always advances in 1/60 s steps regardless of
 * display refresh rate, which keeps physics deterministic and prevents fast
 * bodies from tunnelling through hand-drawn barriers.
 */
export const FIXED_DT = 1 / 60;

export class GameLoop {
  private raf = 0;
  private last = 0;
  private accumulator = 0;
  private running = false;
  private onStep: (dt: number) => void;
  private onRender: (alpha: number) => void;

  constructor(onStep: (dt: number) => void, onRender: (alpha: number) => void) {
    this.onStep = onStep;
    this.onRender = onRender;
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    this.accumulator = 0;
    this.raf = requestAnimationFrame(this.frame);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  /** Pause without losing accumulated time (used for tab visibility). */
  private frame = (now: number): void => {
    if (!this.running) return;
    const raw = (now - this.last) / 1000;
    this.last = now;
    // Clamp so a background tab or long stall cannot spiral the simulation.
    const frameTime = Math.min(raw, 0.1);
    this.accumulator += frameTime;

    let steps = 0;
    while (this.accumulator >= FIXED_DT && steps < 5) {
      this.onStep(FIXED_DT);
      this.accumulator -= FIXED_DT;
      steps++;
    }
    if (steps === 5) this.accumulator = 0;

    this.onRender(this.accumulator / FIXED_DT);
    this.raf = requestAnimationFrame(this.frame);
  };
}
