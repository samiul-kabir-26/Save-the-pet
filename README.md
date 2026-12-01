# Save the Pets

A browser recreation of the puzzle game *Save the Pets*: a pup stands in a
landscape, hazards close in, and you get **one drawn line** to keep it safe.

Drag anywhere on the playfield to draw a barrier. It becomes solid immediately.
Survive the level timer and the pet is saved; fewer ink means more stars.

![type](https://img.shields.io/badge/stack-TypeScript%20%2B%20Canvas%202D-2f3b5c)

---

## Quick start

```bash
npm install
npm run dev        # http://localhost:5173
```

```bash
npm run build      # typecheck + production build into dist/
npm run preview    # serve the production build
npm test           # run the test suite (46 tests)
npm run typecheck  # tsc --noEmit
```

Requires Node 18+. No runtime dependencies — the shipped bundle is ~35 kB
(11.6 kB gzipped) and works entirely offline.

Deploying: `npm run build`, then serve `dist/` from any static host (GitHub
Pages, Netlify, S3, nginx). `vite.config.ts` sets `base: './'`, so it also works
from a sub-path or `file://`-style relative hosting.

---

## Technology choices

| Concern | Choice | Why |
|---|---|---|
| Language | TypeScript (strict) | The simulation is a stateful physics system; strict types keep the entity model honest. |
| Build | Vite | Instant dev reload, tiny static output, no framework runtime. |
| Rendering | Canvas 2D, hand-written | The scene is ~60 primitives. A 3D engine or a sprite/tile framework would add weight and constrain the art style; direct path drawing gives exact control of the cartoon look and smooth 60 fps. |
| Physics | Custom, ~180 lines | The simulation needs exactly one thing: circles bouncing off static capsule segments. A general-purpose engine (Box2D/Matter) is heavier, harder to unit test, and its defaults fight the "line as wall" feel. A small solver is deterministic, testable, and tunable per hazard. |
| UI | Plain DOM + CSS overlays | Menus and HUD are static; no framework re-render cost during play, and the canvas is never touched by UI updates. |
| Audio | WebAudio synthesis | No asset downloads, no licensing issues, no loading step, and no blocking of startup. |
| Persistence | `localStorage` | Progress is small and device-local. No backend. |
| Tests | Vitest | Runs the renderer-free simulation headlessly, fast. |

Three deliberate constraints drove this:

1. **Gameplay logic never imports rendering.** `GameSim` has no DOM or canvas
   references, so the tests exercise the real game, not a mock.
2. **Fixed timestep (1/60 s).** Physics is frame-rate independent; a 144 Hz
   display and a 60 Hz phone behave identically.
3. **Data-driven levels.** A level is a plain object; adding one requires no
   engine changes.

---

## Architecture

```
src/
  main.ts              bootstrap + wiring (input, buttons, lifecycle)
  core/
    loop.ts            fixed-timestep rAF driver, clamped delta, tab-stall guard
    fsm.ts             explicit state machine with declared transitions
  game/
    types.ts           level/hazard/state types, world constants
    levels.ts          20 hand-authored levels
    sim.ts             THE GAME: hazards, ink barrier, timer, win/loss
    physics.ts         deterministic circle-vs-capsule solver
    ink.ts             ink budget, stroke clipping, star rating
    geometry.ts        vector math + seeded RNG
    progress.ts        localStorage save/load with validation
  render/renderer.ts   all canvas drawing (background, pet, bees, ink, FX)
  ui/ui.ts             DOM overlays, HUD, level grid
  audio/audio.ts       synthesized SFX + ambient music
tests/                 physics, ink, simulation, progression, state machine
docs/reference-analysis.md
```

### Game-state lifecycle

```
INITIALIZING → MAIN_MENU → LEVEL_SELECT
                  ↓             ↓
              LEVEL_START → PLAYING ⇄ PAUSED
                  ↑             ↓
                  └──── LEVEL_COMPLETED / LEVEL_FAILED → GAME_COMPLETED
```

Transitions are declared in `core/fsm.ts`, so an illegal jump is impossible. The
simulation is rebuilt from the level definition on every start/restart, which is
what makes restart-during-play safe — there is no leftover state to reset.

### Determinism

Every level seeds a xorshift PRNG from its id, so hazard spawn jitter is
reproducible. Tests assert that two runs of the same level produce identical
bodies.

---

## Implemented mechanics

- **One-line drawing.** Pointer/touch drag builds a polyline; it becomes static
  capsule colliders on release, capped by the level's ink budget.
- **Pet physics.** The pet is a real body: hazards shove it, and a push can
  knock it into spikes or water — not just an instant-touch collision check.
- **Hazards:** bee hives (steering flight toward the pet), rolling thorn balls,
  bombs (fuse or hard impact → blast that damages and shoves), falling water and
  lava, and static spike beds.
- **Win:** pet alive when the timer expires.
- **Lose:** any hazard contact, a blast, a spike bed, or being knocked out of the
  world.
- **Stars:** 3 / 2 / 1 based on ink used, thresholds per level.
- **Hint:** reveals a suggested line and charges its ink cost; available only
  before you commit a line.
- **Skip:** advances without stars.
- **Pause / restart / retry**, auto-pause when the tab is hidden.
- **Persistence:** unlocked level, best stars per level, mute preference.
- **Responsive:** portrait 9:16 playfield that scales to any viewport, touch-first,
  no hover-dependent interactions.

---

## Testing

`npm test` — 46 tests, all passing:

| Suite | Covers |
|---|---|
| `physics.test.ts` | resting on ground, no tunnelling through thin barriers, reflection, determinism, circle separation |
| `ink.test.ts` | budget never exceeded, stroke truncation, star bands, collider conversion |
| `sim.test.ts` | win on timer, loss to bees/spikes, **barrier blocks bees**, **a gapped barrier does not**, ink cap, single-stroke rule, hint rules, determinism, body cap |
| `progress.test.ts` | round-trip, corrupt data recovery, invalid star rejection, best-star retention |
| `fsm.test.ts` | legal boot path, illegal transitions rejected, restart-from-play, listeners |

Verified manually beyond the suite:

- Production build loads in headless Chrome with **no console errors**.
- A scripted CDP playthrough of Level 1: play → splash → draw barrier → win →
  3 stars ("only 420 ink") → progress written to `localStorage` → Next Level →
  level select shows 2 unlocked.

**Not verified:** real-device touch feel, audio on iOS Safari, and side-by-side
visual comparison against the original — see limitations.

---

## Known limitations

1. **The reference was not played interactively.** A YouTube Playable cannot be
   driven by an automated agent and its assets are proprietary. Mechanics were
   triangulated from the game's own listings and several independent hosts; the
   full confidence breakdown and the explicit list of unknowns is in
   [`docs/reference-analysis.md`](docs/reference-analysis.md).
2. **Timer length is contested in sources** (6 s vs 10 s). It is per level here,
   defaulting to 10 s.
3. **One continuous stroke per attempt.** Sources describe "draw a line"; a
   single stroke preserves that constraint. Multi-stroke drawing would be a
   one-line change in `GameSim.startStroke`.
4. **Hint lines are authored per level**, not computed by a solver.
5. **24 of the reference's 300+ levels.** The commercial game repeats layouts
   past ~150; this ships 20 distinct levels covering the observed difficulty arc
   rather than padding with duplicates.
6. **All art and audio are original equivalents** — no proprietary assets were
   extracted.

## License / attribution

Original code, original vector art, synthesized audio. *Save the Pets* is a game
by SUN.STUDIO; this is an independent, unaffiliated recreation.
