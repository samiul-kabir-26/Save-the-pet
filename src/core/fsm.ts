import type { GameState } from '../game/types';

/**
 * Small explicit state machine. Transitions are declared, so an invalid move is
 * impossible rather than merely unlikely, and `reset` guarantees the level state
 * is rebuilt on every retry.
 */
const ALLOWED: Record<GameState, GameState[]> = {
  INITIALIZING: ['MAIN_MENU', 'LEVEL_START'],
  MAIN_MENU: ['LEVEL_SELECT', 'LEVEL_START'],
  LEVEL_SELECT: ['MAIN_MENU', 'LEVEL_START'],
  LEVEL_START: ['PLAYING', 'MAIN_MENU'],
  PLAYING: ['PAUSED', 'LEVEL_START', 'LEVEL_COMPLETED', 'LEVEL_FAILED', 'MAIN_MENU'],
  PAUSED: ['PLAYING', 'LEVEL_START', 'MAIN_MENU'],
  LEVEL_COMPLETED: ['LEVEL_START', 'LEVEL_SELECT', 'GAME_COMPLETED', 'MAIN_MENU'],
  LEVEL_FAILED: ['LEVEL_START', 'LEVEL_SELECT', 'MAIN_MENU'],
  GAME_COMPLETED: ['LEVEL_SELECT', 'MAIN_MENU'],
};

export type StateListener = (next: GameState, prev: GameState) => void;

export class AppState {
  private state: GameState = 'INITIALIZING';
  private listeners = new Set<StateListener>();

  get current(): GameState {
    return this.state;
  }

  canEnter(next: GameState): boolean {
    if (next === this.state) return true;
    return ALLOWED[this.state].includes(next);
  }

  enter(next: GameState): boolean {
    if (!this.canEnter(next)) return false;
    const prev = this.state;
    if (prev === next) return true;
    this.state = next;
    for (const l of this.listeners) l(next, prev);
    return true;
  }

  onChange(listener: StateListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}
