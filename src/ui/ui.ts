import { LEVELS, LEVEL_COUNT } from '../game/levels';
import { totalStars } from '../game/progress';
import type { Progress } from '../game/types';

type ScreenName = 'menu' | 'levels' | 'pause' | 'win' | 'lose' | 'splash';

function el<T extends Element>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing element #${id}`);
  return node as unknown as T;
}

const starMarkup = (filled: number): string => {
  let html = '';
  for (let i = 1; i <= 3; i++) html += `<span${i <= filled ? '' : ' class="off"'}>★</span>`;
  return html;
};

/** Owns every DOM overlay. Contains no game logic. */
export class Ui {
  readonly hud = el<HTMLDivElement>('hud');
  readonly levelPill = el<HTMLDivElement>('level-pill');
  readonly timerText = el<HTMLSpanElement>('timer-text');
  readonly timerArc = el<SVGCircleElement>('timer-arc');
  readonly inkFill = el<HTMLDivElement>('ink-fill');
  readonly inkStars = el<HTMLSpanElement>('ink-stars');
  readonly splashNum = el<HTMLParagraphElement>('splash-num');
  readonly winStars = el<HTMLDivElement>('win-stars');
  readonly winSub = el<HTMLParagraphElement>('win-sub');
  readonly loseSub = el<HTMLParagraphElement>('lose-sub');
  readonly menuStars = el<HTMLParagraphElement>('menu-stars');
  readonly levelGrid = el<HTMLDivElement>('level-grid');
  readonly soundBtn = el<HTMLButtonElement>('btn-sound');
  readonly hintBtn = el<HTMLButtonElement>('btn-hint');
  readonly nextBtn = el<HTMLButtonElement>('btn-next');

  readonly btns = {
    play: el<HTMLButtonElement>('btn-play'),
    levels: el<HTMLButtonElement>('btn-levels'),
    levelsBack: el<HTMLButtonElement>('btn-levels-back'),
    pause: el<HTMLButtonElement>('btn-pause'),
    restart: el<HTMLButtonElement>('btn-restart'),
    hint: this.hintBtn,
    skip: el<HTMLButtonElement>('btn-skip'),
    resume: el<HTMLButtonElement>('btn-resume'),
    pauseRestart: el<HTMLButtonElement>('btn-pause-restart'),
    pauseLevels: el<HTMLButtonElement>('btn-pause-levels'),
    next: this.nextBtn,
    replay: el<HTMLButtonElement>('btn-replay'),
    winLevels: el<HTMLButtonElement>('btn-win-levels'),
    retry: el<HTMLButtonElement>('btn-retry'),
    loseLevels: el<HTMLButtonElement>('btn-lose-levels'),
    sound: this.soundBtn,
  };

  private screens: Record<ScreenName, HTMLElement> = {
    menu: el('screen-menu'),
    levels: el('screen-levels'),
    pause: el('screen-pause'),
    win: el('screen-win'),
    lose: el('screen-lose'),
    splash: el('screen-splash'),
  };

  private lastTimer = '';
  private lastInkStars = '';

  showScreen(name: ScreenName | null): void {
    for (const [key, node] of Object.entries(this.screens)) {
      node.classList.toggle('hidden', key !== name);
    }
  }

  setHudVisible(visible: boolean): void {
    this.hud.classList.toggle('hidden', !visible);
    this.hud.setAttribute('aria-hidden', String(!visible));
  }

  setHintEnabled(enabled: boolean): void {
    this.hintBtn.disabled = !enabled;
  }

  updateHud(levelId: number, timeLeft: number, totalTime: number, inkRatio: number, stars: number): void {
    const label = `Level ${levelId}`;
    if (this.levelPill.textContent !== label) this.levelPill.textContent = label;

    const seconds = Math.ceil(timeLeft);
    const secondsLabel = String(seconds);
    if (this.lastTimer !== secondsLabel) {
      this.lastTimer = secondsLabel;
      this.timerText.textContent = secondsLabel;
    }

    const fraction = totalTime > 0 ? Math.max(0, Math.min(1, timeLeft / totalTime)) : 0;
    const circumference = 326.7;
    this.timerArc.style.strokeDashoffset = String(circumference * (1 - fraction));
    const colour = timeLeft <= 3 ? '#ff6b6b' : timeLeft <= 6 ? '#ffb03a' : '#5cba54';
    if (this.timerArc.style.stroke !== colour) this.timerArc.style.stroke = colour;

    this.inkFill.style.width = `${Math.round(inkRatio * 100)}%`;

    const markup = starMarkup(stars);
    if (this.lastInkStars !== markup) {
      this.lastInkStars = markup;
      this.inkStars.innerHTML = markup;
    }
  }

  setSplash(levelId: number | null): void {
    if (levelId === null) {
      this.showScreen(null);
      return;
    }
    this.splashNum.textContent = String(levelId);
    this.showScreen('splash');
  }

  updateMenu(progress: Progress): void {
    this.menuStars.textContent = `★ ${totalStars(progress)} / ${LEVEL_COUNT * 3}`;
    this.soundBtn.textContent = progress.muted ? '🔇' : '🔊';
    this.soundBtn.setAttribute('aria-label', progress.muted ? 'Unmute sound' : 'Mute sound');
  }

  updateWin(stars: number, inkUsed: number, isLast: boolean): void {
    this.winStars.innerHTML = starMarkup(stars);
    if (isLast) {
      this.winSub.textContent = `Every pet is safe! ${Math.round(inkUsed)} ink used.`;
    } else {
      this.winSub.textContent =
        stars === 3
          ? `Perfect — only ${Math.round(inkUsed)} ink.`
          : `${Math.round(inkUsed)} ink used. Use less for more stars.`;
    }
    this.nextBtn.classList.toggle('hidden', isLast);
  }

  renderLevels(progress: Progress, currentLevel: number, onPick: (id: number) => void): void {
    this.levelGrid.innerHTML = '';
    for (const level of LEVELS) {
      const unlocked = level.id <= progress.unlocked;
      const stars = progress.stars[level.id] ?? 0;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'level-btn';
      if (!unlocked) btn.classList.add('locked');
      if (level.id === currentLevel) btn.classList.add('current');
      btn.disabled = !unlocked;
      btn.innerHTML = `<span>${unlocked ? level.id : '🔒'}</span><span class="mini-stars">${
        unlocked ? starMarkup(stars) : ''
      }</span>`;
      btn.addEventListener('click', () => {
        if (unlocked) onPick(level.id);
      });
      this.levelGrid.appendChild(btn);
    }
  }
}
