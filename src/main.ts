import './styles.css';
import { AppState } from './core/fsm';
import { GameLoop } from './core/loop';
import { AudioBus } from './audio/audio';
import { Renderer } from './render/renderer';
import { GameSim } from './game/sim';
import { getLevel, LEVEL_COUNT } from './game/levels';
import { loadProgress, recordCompletion, saveProgress } from './game/progress';
import { Ui } from './ui/ui';
import { WORLD_HEIGHT, WORLD_WIDTH, type GameState } from './game/types';
import type { Vec } from './game/geometry';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const renderer = new Renderer(canvas);
const state = new AppState();
const ui = new Ui();

let progress = loadProgress();
const audio = new AudioBus(progress.muted);

let sim: GameSim | null = null;
let levelId = 1;
let introLeft = 0;
let pointer: Vec | null = null;

renderer.resize();

// --------------------------------------------------------------- level flow

function startLevel(id: number): void {
  const clamped = Math.max(1, Math.min(LEVEL_COUNT, id));
  levelId = clamped;
  sim = new GameSim(getLevel(clamped));
  introLeft = 1.05;
  audio.unlock();
  state.enter('LEVEL_START');
  ui.setHudVisible(false);
  ui.setSplash(clamped);
}

function completeLevel(): void {
  if (!sim) return;
  const isLast = levelId >= LEVEL_COUNT;
  progress = recordCompletion(progress, levelId, sim.stars);
  saveProgress(progress);
  ui.updateMenu(progress);
  audio.play('win');
  state.enter('LEVEL_COMPLETED');
  if (isLast) state.enter('GAME_COMPLETED');
  ui.setHudVisible(false);
  ui.updateWin(sim.stars, sim.inkUsed, isLast);
  ui.showScreen('win');
}

function failLevel(): void {
  if (!sim) return;
  audio.play('lose');
  state.enter('LEVEL_FAILED');
  ui.setHudVisible(false);
  ui.showScreen('lose');
}

function openLevels(): void {
  ui.renderLevels(progress, levelId, (id) => {
    audio.play('click');
    startLevel(id);
  });
  state.enter('LEVEL_SELECT');
  ui.setHudVisible(false);
  ui.showScreen('levels');
}

function openMenu(): void {
  state.enter('MAIN_MENU');
  ui.updateMenu(progress);
  ui.setHudVisible(false);
  ui.showScreen('menu');
}

// ------------------------------------------------------------------- update

function update(dt: number): void {
  const current = state.current;

  if (current === 'LEVEL_START') {
    introLeft -= dt;
    if (introLeft <= 0) {
      state.enter('PLAYING');
      ui.setSplash(null);
      ui.setHudVisible(true);
    }
    return;
  }

  if (current !== 'PLAYING' || !sim) return;

  sim.update(dt);

  if (sim.outcome === 'won') completeLevel();
  else if (sim.outcome === 'lost') failLevel();
}

function render(): void {
  renderer.draw({ state: state.current, t: performance.now() / 1000, sim, pointer });

  if (state.current === 'PLAYING' && sim) {
    ui.updateHud(
      levelId,
      sim.timeLeft,
      sim.def.timer,
      sim.inkRatio,
      sim.previewStars(),
    );
    ui.setHintEnabled(sim.hintAvailable());
  }
}

const loop = new GameLoop(update, render);

// -------------------------------------------------------------------- input

function toWorld(e: PointerEvent): Vec {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - rect.left) / rect.width) * WORLD_WIDTH,
    y: ((e.clientY - rect.top) / rect.height) * WORLD_HEIGHT,
  };
}

canvas.addEventListener('pointerdown', (e) => {
  audio.unlock();
  if (state.current !== 'PLAYING' || !sim) return;
  try {
    canvas.setPointerCapture(e.pointerId);
  } catch {
    // capture is an optimisation, not a requirement
  }
  pointer = toWorld(e);
  sim.startStroke(pointer);
});

canvas.addEventListener('pointermove', (e) => {
  if (state.current !== 'PLAYING' || !sim) return;
  pointer = toWorld(e);
  if (sim.drawing) sim.moveStroke(pointer);
});

function endPointer(e: PointerEvent): void {
  pointer = null;
  if (state.current !== 'PLAYING' || !sim) return;
  const before = sim.inkSegments.length;
  sim.endStroke();
  if (sim.inkSegments.length > before) audio.play('draw');
  try {
    if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
  } catch {
    // ignore: pointer already released by the browser
  }
}

canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);

// ------------------------------------------------------------------ buttons

ui.btns.play.addEventListener('click', () => {
  audio.unlock();
  audio.play('click');
  startLevel(progress.unlocked);
});

ui.btns.levels.addEventListener('click', () => {
  audio.play('click');
  openLevels();
});

ui.btns.levelsBack.addEventListener('click', () => {
  audio.play('click');
  openMenu();
});

ui.btns.pause.addEventListener('click', () => {
  if (state.current !== 'PLAYING') return;
  audio.play('click');
  state.enter('PAUSED');
  ui.showScreen('pause');
});

ui.btns.resume.addEventListener('click', () => {
  if (state.current !== 'PAUSED') return;
  audio.play('click');
  state.enter('PLAYING');
  ui.showScreen(null);
});

function restart(): void {
  audio.play('click');
  startLevel(levelId);
}

ui.btns.restart.addEventListener('click', restart);
ui.btns.pauseRestart.addEventListener('click', restart);
ui.btns.replay.addEventListener('click', restart);
ui.btns.retry.addEventListener('click', restart);
ui.btns.pauseLevels.addEventListener('click', openLevels);
ui.btns.winLevels.addEventListener('click', openLevels);
ui.btns.loseLevels.addEventListener('click', openLevels);

ui.btns.next.addEventListener('click', () => {
  audio.play('click');
  startLevel(levelId + 1);
});

ui.btns.hint.addEventListener('click', () => {
  if (state.current !== 'PLAYING' || !sim) return;
  if (sim.applyHint()) audio.play('click');
});

ui.btns.skip.addEventListener('click', () => {
  if (state.current !== 'PLAYING') return;
  audio.play('click');
  progress = { ...progress, unlocked: Math.max(progress.unlocked, Math.min(LEVEL_COUNT, levelId + 1)) };
  saveProgress(progress);
  ui.updateMenu(progress);
  if (levelId < LEVEL_COUNT) startLevel(levelId + 1);
  else openMenu();
});

ui.btns.sound.addEventListener('click', () => {
  progress = { ...progress, muted: !progress.muted };
  audio.setMuted(progress.muted);
  if (progress.muted) audio.stopMusic();
  else audio.startMusic();
  saveProgress(progress);
  ui.updateMenu(progress);
});

// ------------------------------------------------------------- lifecycle glue

state.onChange((next: GameState) => {
  if (next === 'PLAYING') ui.setHudVisible(true);
});

window.addEventListener('resize', () => renderer.resize());

document.addEventListener('visibilitychange', () => {
  if (document.hidden && state.current === 'PLAYING') {
    state.enter('PAUSED');
    ui.showScreen('pause');
  }
});

document.addEventListener('contextmenu', (e) => e.preventDefault());

// ------------------------------------------------------------------ bootstrap

openMenu();
if (!progress.muted) audio.startMusic();
loop.start();
