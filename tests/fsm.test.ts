import { describe, expect, it, vi } from 'vitest';
import { AppState } from '../src/core/fsm';

describe('AppState', () => {
  it('starts initializing', () => {
    expect(new AppState().current).toBe('INITIALIZING');
  });

  it('allows the documented boot path', () => {
    const fsm = new AppState();
    expect(fsm.enter('MAIN_MENU')).toBe(true);
    expect(fsm.enter('LEVEL_START')).toBe(true);
    expect(fsm.enter('PLAYING')).toBe(true);
    expect(fsm.current).toBe('PLAYING');
  });

  it('rejects an impossible transition', () => {
    const fsm = new AppState();
    fsm.enter('MAIN_MENU');
    // cannot jump straight into gameplay without starting a level
    expect(fsm.enter('PLAYING')).toBe(false);
    expect(fsm.current).toBe('MAIN_MENU');
  });

  it('allows restarting directly from play', () => {
    const fsm = new AppState();
    fsm.enter('MAIN_MENU');
    fsm.enter('LEVEL_START');
    fsm.enter('PLAYING');
    expect(fsm.enter('LEVEL_START')).toBe(true);
  });

  it('notifies listeners with previous and next state', () => {
    const fsm = new AppState();
    const listener = vi.fn();
    fsm.onChange(listener);
    fsm.enter('MAIN_MENU');
    expect(listener).toHaveBeenCalledWith('MAIN_MENU', 'INITIALIZING');
  });

  it('stops notifying after unsubscribe', () => {
    const fsm = new AppState();
    const listener = vi.fn();
    const off = fsm.onChange(listener);
    off();
    fsm.enter('MAIN_MENU');
    expect(listener).not.toHaveBeenCalled();
  });

  it('supports the full completion and failure loops', () => {
    const fsm = new AppState();
    fsm.enter('MAIN_MENU');
    fsm.enter('LEVEL_START');
    fsm.enter('PLAYING');
    expect(fsm.enter('LEVEL_FAILED')).toBe(true);
    expect(fsm.enter('LEVEL_START')).toBe(true);
    expect(fsm.enter('PLAYING')).toBe(true);
    expect(fsm.enter('LEVEL_COMPLETED')).toBe(true);
    expect(fsm.enter('LEVEL_SELECT')).toBe(true);
  });
});
