# Phase 14 — The expansion: 15 levels, three worlds, new moves

← [PRD spine](../PRD.md) · prev: [Phase 12](phase-12-touch.md) (Phase 13 was a polish pass with no document of its own)

> Global Constraints and the Codex review protocol live in [PRD.md](../PRD.md) and apply here in full.
> Owner decisions 2026-12-21: scope **Huge (15 levels)**, fal budget **up to $40**, Vercel **preview**
> deploys allowed, and the process rules trimmed (see PRD.md § The Codex review protocol and § The QA
> agent protocol).

### 1. Goal and scope

Make the game far more fun and three times longer. The five shipped levels stay as **World 1 — The
Foundry**. Two new worlds follow, and each one adds a move and new level pieces, so the game teaches
something new every few minutes instead of repeating one jump.

| World | Levels | New move (unlocked by the level's `abilities` property) | New pieces |
|---|---|---|---|
| 1 · The Foundry | 01–05 (shipped, unchanged) | — | — |
| 2 · The Rooftops | 06–10 | **Steam boots: double jump** | checkpoints · steam vents · crumbling grates · moving piston lifts |
| 3 · The Clocktower | 11–15 | **Grip gauntlets: wall slide + wall jump**, then **steam dash** | conveyors · a flying clockwork drone · **level 15: the Foreman boss** |

Plus, across all 15:
- **Checkpoints** (a brass steam valve): touching one moves the respawn point there.
- **Star ranks**: ★ for finishing, ★ for every gear, ★ for finishing without dying. They are saved per
  level and shown in the level menu.
- **A level menu for 15 levels**: the same five-row layout, paged by world (←/→, or a tap on the world tabs).

**Abilities come from the LEVEL, not the save.** A level's `abilities` map property lists its moves,
so every level's design is deterministic and testable from its own bytes. World 1 carries none, which
is what keeps every World-1 gate and the shipped bytes untouched.

Out of scope: changing levels 01–05, changing STYLE.md §2–§5, adding any dependency, and production deploys.

#### Slices

| Slice | Content | Art |
|---|---|---|
| **14A** | abilities property; double jump; wall slide/jump; checkpoints; vents; one-way ledges (moving, crumbling, conveyor); parser and builder support; grey-box draw; star ranks; menu paging; **levels 06–10** | none (grey-box) |
| **14B** | dash (keyboard key + touch button); flying drone; Foreman boss; **levels 11–15** | none (grey-box) |
| **14C** | art and audio for every new piece, inside the $40 ceiling: batch-ask before any run over 5 generations | fal |
| **14D** | QA gate, Vercel **preview**, owner playtest | — |

### 2. Required skills

`tilemaps` · `sprites-and-images` · `graphics-and-shapes` · `scenes` · `input-keyboard-mouse-touch` ·
`fal-gamedev` (14C only) · `genmedia` (14C only) · `e2e-playwright-testing` (specs) · `playwright-cli` (drive the running game) ·
`mattpocock-skills:tdd`. **Not** `physics-arcade`: collision is our own sim.

### 3. Vault-in

See [lessons/phase-14-expansion.md](../lessons/phase-14-expansion.md).

### 4. Codex plan review

**Ran 2026-12-21, one round: REVISE, 14 findings, all applied.** The result and its triage are in
[reviews/phase-14-plan.md](../reviews/phase-14-plan.md).

### 5. Deliverables

`src/sim/pieces.ts` (moves and pieces) · `src/sim/tick.ts` and `src/sim/playerMotion.ts` (lettered and widened steps only) ·
`src/sim/events.ts` · `src/game/tilemap.ts` · `tools/gen/levelBuilder.mjs` ·
`tools/gen/levels/level-06.mjs` … `level-15.mjs` · `src/scenes/piecesLayer.ts` · `src/game/save.ts` (stars) ·
`src/scenes/LevelSelectScene.ts` (paging) · `tests/unit/phase14-moves.test.ts` and the tests beside each.

### 6. QA gate

| # | Criterion | Method | Owner |
|---|---|---|---|
| 14.1 | Levels 01–05 are byte-identical to `main`, and the World-1 gates still run over exactly those five and stay green | `git diff main -- public/assets/levels/level-0[1-5].tmj` + `npm test` | — |
| 14.2 | Double jump: exactly one air jump per airtime, only in a level whose `abilities` grants it, reset on landing; red-proved by granting a second | `npm test` | voltagent-qa-sec:qa-expert |
| 14.3 | Wall slide caps fall speed only while pushing into a wall; a wall jump kicks away from the wall on the tick it is pressed | `npm test` | voltagent-qa-sec:qa-expert |
| 14.4 | A checkpoint moves the respawn point; a death after it respawns there, not at the level start | `npm test` | voltagent-qa-sec:qa-expert |
| 14.5 | Vents, crumbling grates, moving lifts and conveyors behave as their tick counts say, deterministically, with a red-proved gate each | `npm test` | voltagent-qa-sec:qa-expert |
| 14.6 | Every new level 06–15 is finished by the auto-player in a world built through `worldOptionsFor(parseLevel(...))` (the browser's path), with the moves its `abilities` grants | `npm test` | voltagent-qa-sec:qa-expert |
| 14.7 | Every new piece is DRAWN: a draw-path gate per piece module | `npm test` | voltagent-qa-sec:code-reviewer |
| 14.8 | The level menu reaches all 15 levels by keyboard and by touch, with the 44 CSS px floor held | `npm run test:e2e` | e2e |
| 14.9 | Star ranks save, survive a reload, and a corrupt save entry still reads as locked | `npm test` + `npm run test:e2e` | e2e |
| 14.10 | Each new world is fun to play: owner hands-on on the preview deploy | `playwright-cli` + hands-on *(C4)* | play |
| 14.11 | The new levels read clearly at 60 Hz on the owner's device: no invisible hazard, no blind drop | `playwright-cli` + hands-on | play |
| 14.12 | Art spend stays inside $40, every generation logged with its `request_id` | [GENERATION-LOG.md](../GENERATION-LOG.md) | — |
| 14.13 | The diff reviewed adversarially for defects the gates cannot see | one brief | voltagent-qa-sec:code-reviewer |
| 14.14 | `npm run build` clean, `verify-dist` passes, and the catalog holds 15 levels | command | — |
| 14.17 | Dash fires from the keyboard key AND the touch button, once per airtime | `npm test` + `npm run test:e2e` | e2e |
| 14.18 | Level 15 cannot complete until the Foreman is defeated | `npm test` | voltagent-qa-sec:qa-expert |
| 14.15 | **Codex plan review ran; every finding applied or recorded** | [reviews/phase-14-plan.md](../reviews/phase-14-plan.md) | codex |
| 14.16 | **Codex implementation review ran on the diff; every finding applied or recorded** | [reviews/phase-14-impl.md](../reviews/phase-14-impl.md) | codex |

**Regression set:** the full unit suite, `npm run test:sim-isolated` (every new sim module is
engine-free), and the e2e suite run per project.

### 7. Vault-out

To be written at the end of 14D.

### 8. Demo

Open the level menu and page to World 2. In level 06 the help banner introduces the steam boots; jump
twice to cross a gap World 1 could not. Touch a valve, fall in a pit, and respawn at the valve. Ride a
piston lift, then a vent. Finish with every gear and no deaths for three stars.
