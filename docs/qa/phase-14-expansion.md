# Phase 14 — QA log (in progress)

Started 2026-12-21 on branch `game-expansion`. This file records what the 14A and 14B slices proved,
what they narrowed, and what is still open. It is not a verdict table yet; the gate owners have not run.

## Proved so far (14A — World 2)

| What | Evidence |
|---|---|
| Air jump, wall slide/jump, checkpoints, vents, ledges (moving, crumbling, belt) in the sim | `tests/unit/phase14-moves.test.ts` (20), red-proofs M14-1..3 |
| A ledge never carries its rider into a solid | phase14-moves "a rider straddling a sinking lift…" — red with the raw carry, green with `carry()` |
| Measured reach: 6.75 / 4.5 tiles single, 10.5 / 7.5 with the air jump | `tests/unit/phase14-reach.test.ts` |
| Levels 06–10 finish under every gate seed, with enemies, and hazard-free without | `level-completable`, `level-hazard-free` (auto-player built through `worldOptionsFor`) |
| …and each is finished USING its move or piece | level-completable "is finished with the moves and pieces it ships" |
| Red-proofs of the hand-off and the content | M14-4 drop `ledges` from `worldOptionsFor` → 15 red; M14-5 drop level-06 `abilities` → 4 red; M14-6 drop a level-07 vent → 5 red; M14-7 drop a level-09 ferry → 5 red; M14-8 drop `pieces` from the draw context → typecheck red. All reverted; 99/99 after |
| Pieces drawn, blended, in the pinned draw order | `pieces-draw-path.test.ts`, `frame-draw-order.test.ts` |
| Menu pages by world | `menu-pages.test.ts`; `phase-08-complete.spec.ts` (chromium-gpu, 4/4) now pins 10 rows, page 1 drawn and pages 2+ hidden |
| 14.9 Star ranks (finish · all gears · no death), menu row and completion panel, save stays v1-compatible | `phase14-stars.test.ts` (5), `hud-fade.test.ts` 5th line, `phase-08-complete.spec.ts` line 4. Seven mutations each watched red, then reverted: drop `world.deaths` from `recordCompletion`; drop `world.deaths += 1`; drop the `flawless` spread in `cloneSave`, in `mergeSaves`, in `writeProgress`; drop the menu `starMarks`; drop it from `readEntry` |
| 14.11 Each World 2 level names its new move on a sign at the spawn | `pieces-draw-path.test.ts` 14.11 (every level that grants a move or ships a piece has an `intro`, and `addIntroSign` draws it; `GameScene` calls it). Screenshotted at 1280×720 and 1600×600: on the brick below the walkway, clear of the help banner at both widths |
| Real boot of level-06 from menu page 2, player runs; LEFT returns to World 1 | `tests/e2e/phase-14-worlds.spec.ts` (2/2, chromium) |
| World 2 gears are collectable (closes the OPEN row below) | level-completable "a clean run collects every gear" × 3 seeds, for every level with a Phase 14 move, piece or foe. Eighteen World 2 gears sat 2–4 tiles off the only route and were moved onto it (and 21 in World 3 as it was authored). Mutation: a level-06 gear moved to row 4 → 3 red; reverted → 114/114 |

## Proved so far (14B — World 3)

| What | Evidence |
|---|---|
| 14.17 Dash (E / X, touch button on dash levels): 12 ticks at 20 px, no gravity in the air, one air dash per flight, 30-tick cooldown, a 6-tick press buffer so a same-tick jump or a hit-stop cannot eat it | `phase14-moves.test.ts` "14.12 dash" (8). Two vacuous first drafts found by mutation and rewritten: "landing restores" (a ground dash never needed the air dash) and the freeze test (a 4-tick freeze sat inside the 6-tick buffer) |
| Measured dash reach: 12.25 tiles alone at its best timing, 16.25 with the air jump; a 13-tile gap needs both | `phase14-reach.test.ts` (swept every 2 ticks) |
| Touch dash control is built only for a dash level, and dropped on rebind | `touch-sim-doors.test.ts` 14.12 (3). Mutations red: no `syncDash`, no latch, no drop |
| E reaches the sim in the real game | `phase-14-worlds.spec.ts` "E dashes a standing player forward". Mutation: the E/X binding emptied → 1 red; restored → green |
| 14.6 / 14.7 Steam drone: path, freeze hold, contact hurt with knockback, one swing kills it | `phase14-foes.test.ts`. Mutations red: no drone strike, `foeContact` disabled, freeze guard removed |
| 14.18 The Foreman: walk → windup (orange) → charge → dazed; harmless while dazed; the exit stays shut until he falls; he keeps his wounds when the player respawns | `phase14-foes.test.ts`. Mutations red: the goal gate removed, `foremanHarmful` ignoring stunned |
| 14.6 Levels 11–15 (dash intro, drone alley, gear train, long climb, the Foreman) finish, collect every gear, and each USES the dash; level-15 is finished by defeating the Foreman | level-completable (15 levels). The auto-player gained a fight policy (close in, swing in reach, jump the charge). Mutation: the policy off → level-15 4 red. ⚠️ Removing the exit gate does NOT redden level-completable (the policy fights before it walks to the door); `phase14-foes` is the gate for that |
| Levels 12 and 15 boot clean (drones and the Foreman drawn by Phaser) | `phase-14-worlds.spec.ts` (5/5, chromium) |
| Menu: 15 rows, three pages | `phase-08-complete.spec.ts` (chromium-gpu, 4/4) |
| 14.2–14.3 Wall jump reachable in play: level-14's grip chimney (an 11-tile cliff past the 7.5-tile air jump) | level-completable: level-14 uses ≥ 1 wall kick AND "cannot be finished without wallJump" / "without dash" for every level that grants them. Mutation: `wallJump` dropped from level-14 → 8 red. `tilemap-data`'s rise ceiling widened (not narrowed) for a gripping level: tallest solid + one jump |
| Foe content pinned per level | `phase14-foes` "the shipped levels place exactly these foes". Mutations: level-15 without `foreman` → red; level-12 without `drones` → red; `foeDraws` dropped from `pieceDraws` → 2 red (`pieces-draw-path` foe bodies) |
| 14.11 A touch player's signs name no keys | `pieces-draw-path` "drops every (key names) aside on touch". Mutation: `introFor` returning the raw text → red |
| 14.8 The paged menu answers a finger | **Defect found and fixed:** the page-turn arrows sat flush against the rows, so `touchTargetsFit` failed the pair and `attachTapRoutes` killed every menu tap on a phone, with no rotate prompt (the prompt was given fewer targets). Arrows now inset by the row gap, and the prompt takes the same targets as the route. `menu-pages.test.ts` (red with the gap at 0). Four `phase-12-*` touch specs had counted the arrows as level rows; they now filter to `row-*` |
| 14.17 touch half | `phase-14-touch-dash.spec.ts` (chromium-touch; routed by `specRouting.ts`). Mutation: the button's `latchDashPress` removed → red |
| 14.1 | `git diff main -- public/assets/levels/level-0[1-5].tmj`: empty |
| e2e, per project | chromium 112 · chromium-gpu 71 · chromium-dpr2 8 · chromium-touch 39 + 1 · chromium-touch-gpu 3 · chromium-prod 6 · webkit 2. All passed |
| 14.14 Whole suite and build | `vitest run` 229 files / 3659 tests; `test:sim-isolated` 3621 + 13 skipped; `npm run build` → verify-dist "15 level(s)" |

## Gates NARROWED to World 1, and what replaces them

These suites encode the single-jump design or a 2026-08 census of the five Foundry levels. They now read
`WORLD_1_ENTRIES` (`tests/unit/tilemap-data-fixtures.ts`). The owner should know each one:

| Suite | Why World 1 only | World 2 replacement | Status |
|---|---|---|---|
| `level-reach` (single-jump reachability graph; also run by level-completable / hazard-free) | the graph has no air jump, dash, vents or ledges | auto-player completion + non-vacuity + clean-run gear collection | gears: **closed** (above). **OPEN:** no `jumpVelocity − 1` margin check for Worlds 2–3 |
| `level-ramp`, `level-hazard-ramp` | the Phase 8 difficulty ramp across five levels | none | **OPEN:** no measured ramp for Worlds 2–3 |
| `sentry-coverage` | pins nine sentries / three walled shots | none | **OPEN:** before filtering, it flagged the level-08 sentry at (7584, 1440) covering 6/12 of its ground |

## Still open

- Secret cogs (named in the owner's scope) are NOT built: every gear sits on the auto-player's route so the all-gears star is provable. An off-route cog needs its own proof.
- level-13's first draft put a scavenger beside the exit; a hit threw the bot over the door and it hopped at the right wall. Traced: a bot artefact (it never walks back), not an entry bug. The exit moved two tiles.
- Drones step per tick and are not render-interpolated: at 240 Hz they move in 60 Hz steps.
- The help banner does not name E / X. The level-11 sign does. The banner is capped at two wrapped rows (`hud-layout.test.ts`), and adding a key it shows on every level risks a third row.
- Hands-on play of Worlds 2 and 3, including whether the Foreman is fun — owner only.
- 14D (gate owners, Codex review, preview deploy).

## 14C — art and audio, 2026-12-22

Generations, request ids and costs (≤ $2.59 quoted): [generations/phase-14-art.md](../generations/phase-14-art.md).

| Check | Evidence | Result |
|---|---|---|
| Pieces and foes draw as art; the rect under each is hidden | `phase14-art.test.ts`, fake scene | ✅ 19/19. Mutations: `setVisible(false)` removed, Foreman flip off, belt scroll 0, lamp stuck off, and the cue mapping each went red (1 failed / 18 passed). All restored. |
| A missing texture leaves the rect drawing (and one missing Foreman state drops all four) | same | ✅ |
| World 2/3 far backdrop chosen by the level, World 1 unchanged | same, plus `parallax-draw-path` | ✅. Mutations: the rig ignores the world, and GameScene stops passing it. Both red. |
| In-engine: level-13 and level-15 load the textures and draw `bg-w3-far`, never `bg-far` | `tests/e2e/phase-14-art.spec.ts` (chromium) | ✅ 2/2. Screenshots in `docs/evidence/phase-14/` |
| The belt tiles without a seam, and the player rides its top | a hand-driven run, viewed | ✅ (mirroring doubled a roller; replaced by a whole-period crop) |
| Shipped bytes: every piece decodes and has transparency; state groups share one size; backdrops loop ≥ 2 views and pass the seam gate | `phase14-art.test.ts`, `shipped-backgrounds.test.ts` | ✅ |
| Audio: dash and checkpoint have their own cues; older gains and WAVs are byte-identical; the stack stays at −3.00 dBFS | `assets:audio` output, `git status` | ✅ |
| 🔴 `assets:audio` dropped the beds' `altUrls` (Safari m4a) on re-run | `audio-alternates` and `audio-catalog` went red | **Fixed** in `build-audio.mjs`: the merge keeps a row's `altUrls`. A latent bug, older than Phase 14. |
| ⚠️ The `checkpoint` master peaks at −16.1 dBFS, so its gain is capped at 1 | `assets:audio` table | Open. Audible but below its −5 target; a re-roll is $0.02. |
| ⚠️ Boot payload +13.4 MB (two far layers) | file sizes | Accepted. The alternative was per-world loading or reused far layers. |
| Clip sheets: the Foreman's walk and charge and the drone's flight play; a still mode stops the clip and the next clip mode restarts it; no clip registered leaves the stills | `phase14-art.test.ts` | ✅ 22/22. Mutations: clips never play, and the restart routed through `playIfChanged` (whose `getName()` survives `stop()`, so walk → windup → walk would freeze). Each 1 failed / 21 passed. Restored. |
| 🔴 `(add.sprite ?? add.image)(…)` detached the factory from `this`, and Phaser threw in `create()` | the e2e spec, 2 failed | **Fixed**: called as a method. The fake scene's factories now check `this`, and the detached call turns 6 unit tests red. |
| In-engine: the clips advance | `phase-14-art.spec.ts`: > 2 distinct sheet frames over 90 SIM TICKS, sampled in the page each animation frame | ✅ 2/2. Mutation: the clip paused on frame 0 after play turned both red (2 failed); restored, 2 passed. Shots: `level-15-foreman-rush.png`, `level-13-drone-fly.png` |
| Sheet gates: one closed cycle window, loop wrap, motion floor, figure ≥ 8 px from the video edge | `buildPhase14Sheets.mjs` | ✅ 3/3 (the charge's first clip failed the edge gate and was discarded) |
| Catalog gates take the new rows: `shipped-sheets` pins the 19 keys and runs 4.3/4.4/4.9 on every row; `asset-catalog`'s slug-bounds check names the 3 piece sheets instead of skipping them (their size is pinned against the PNG in `phase14-art`) | both suites | ✅. Mutation: `foreman-rush.png` frames 4–7 overwritten with frame 3 (a cycle that never returns) turned 4.9 loop-wrap red (1 failed / 68 passed); restored byte-identical, 69 passed. Overwriting only the last frame stayed GREEN, as the gate's own doc says: a jump inside the clip raises the budget. `every-slug-loop-gate` reads `/characters/` urls only and does not see these rows. ⚠️ The slug-bounds exemption is a reviewable decision for 14D. |
| ⚠️ The charge clip twists side to side within a stride | contact sheet, viewed | Open: for the owner's playtest. Deleting its catalog row brings back the charge still. |

