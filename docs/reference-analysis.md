# Reference Analysis — *Save the Pets*

Status: **partial**. This document distinguishes what was verified from public
sources from what could not be confirmed. It does **not** claim direct play of the
YouTube Playable.

## 1. Reference target

- YouTube Playable: `UgkxRJM_UQffOTWCkiLTJZUZstzIX0ciqi08` ("Save The Pets", ~38M plays,
  listed as a Playable by SUN.STUDIO).
- **Limitation:** a YouTube Playable cannot be driven interactively by an automated
  agent, and its internal assets are proprietary. It was therefore not played
  frame-by-frame. Behaviour below is triangulated from the game's own store
  listings/descriptions and from several independent web hosts of the same title,
  treated as secondary evidence.
- Confidence markers: **[V]** verified in ≥2 independent sources, **[1]** single
  source, **[?]** unresolved / contradictory.

## 2. Gameplay description

A one-level-at-a-time physics puzzle. A dog stands on/in a small landscape. Bees
(and later lava, water, spikes, bombs, thorn balls) threaten it. The player draws
**one** line with mouse/finger; the line instantly becomes a solid static barrier.
If the dog survives the level's timer without being hit, the level is cleared and
1–3 stars are awarded based on how much ink was used. **[V]**

## 3. Mechanics breakdown

| Mechanic | Detail | Conf. |
|---|---|---|
| Draw barrier | Drag to draw a freeform polyline; it becomes solid collision geometry immediately on release. | [V] |
| Ink budget | Drawing is limited by an ink allowance per level; exceeding it is prevented. | [V] |
| Win condition | Dog unharmed when the survive timer expires. | [V] |
| Lose condition | A hazard touches the dog before the timer expires. | [V] |
| Timer | Contradictory: 6 s (2023 Citigo listing) vs 10 s (2025 Playgama listing). Modelled **per level**, default 10 s. | [?] |
| Stars | 1–3, higher for less ink. Exact thresholds not public. Modelled as ink-percentage bands. | [1] |
| Hazard roster | Bees (primary), lava, water, spikes/thorn balls, bombs. | [V] |
| Hint | Hint button reveals/blanks a suggested line (paid/limited in originals). | [1] |
| Skip | Skip button advances a level without solving. | [1] |
| Levels | 300+ in commercial versions; later levels repeat layouts. | [V] |
| Persistence | Level progress + best stars saved (cloud saves in the original). Implemented locally. | [V] |
| Pets | Later versions let you unlock/customise pets. Treated as out of scope for fidelity. | [1] |

### Physics behaviour (modelled, not observed frame-by-frame)
- Gravity pulls unbounded objects down; the drawn line blocks them.
- Bees steer toward the dog and are deflected by the barrier.
- Hovering beehives drop bees from above; rolling hazards (thorn balls, bombs)
  bounce off the line with restitution.
- Water/lava fall and pool; contact with the dog is lethal. **[1]**

## 4. Controls

- Mouse drag / touch drag: draw. One line per attempt. **[V]**
- No keyboard requirement; portrait-first orientation. **[1]**
- Restart / retry after failure. Pause. **[1]**

## 5. Game-state transitions

```
MAIN_MENU → LEVEL_START → PLAYING → (LEVEL_COMPLETED | LEVEL_FAILED)
                 ↑            |                |            |
                 └── restart ─┴── pause ──┐     └── next ────┘
                                          └→ PAUSED → PLAYING
LEVEL_COMPLETED (last level) → GAME_COMPLETED
```

## 6. Level progression / difficulty

Observed pattern across sources **[V] + inference**:
1. Early: bees from one direction, generous ink, long barrier trivial.
2. Mid: hazards from two directions, forced to cover dog and ground gap.
3. Later: additions of hazards (bombs that explode on impact, lava pools,
   spikes below), tighter ink budgets, less advantageous dog placement.

Layouts repeat after a few hundred levels in the commercial builds. **[V]**

Our recreation ships a hand-authored curve of 24 levels spanning these phases,
not 300 repeats.

## 7. UI inventory

- Main menu (title, Play, audio toggle).
- Level select grid with per-level stars and lock state.
- Gameplay HUD: level number, timer ring, ink meter.
- In-game buttons: pause, restart, hint, skip.
- Win overlay: stars, ink used, Next / Replay / Levels.
- Fail overlay: Retry / Levels.
- Pause overlay.
- **[?]** Exact typography, button chrome and menu copy — not verifiable.

## 8. Visual / audio inventory

- Flat vector cartoon style, thick outlines, warm cartoon palette. **[V, screenshots]**
- Cute dog; yellow striped bees; brown branch-hung beehives; green grass with
  V-shaped pits; grey metal spikes; blue water; orange lava. **[V]**
- Reactions: dog idle bob, alarm on hazard proximity, victory hop, defeat flop. **[1]**
- Audio: short playful SFX for draw/block/hit/win/lose, light background music. **[1]**
- All assets in this build are original vector/CSS/WebAudio equivalents.

## 9. Explicit unknowns

- Exact ink allowance per level and star thresholds.
- Exact timer per level.
- Exact bee steering algorithm and speeds.
- Exact hint implementation.
- Exact level layouts for any specific level number.
- Precise menu/transition timings.

Nothing in this list was invented and presented as observed fact; each is a
documented design decision.
