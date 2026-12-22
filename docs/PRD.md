# Steampunk Platformer — Phased PRD

**This file is the spine. Each phase is its own document in [`prd/`](prd/).**
Read this once, then read only the phase you are executing.

> **For execution:** work from the phase document's plan (the `superpowers` plugin it once named is
> not installed — removed 2026-12-21). Order within a phase is always:
> **vault-in → invoke required skills → Codex plan review → build → QA gate (incl. Codex
> implementation review) → vault-out → STOP for approval.**

**Goal:** A short browser platformer — 3–5 levels, Victorian industrial steampunk, all art generated
through fal.ai — built as a learning exercise with a hard QA gate at every phase.

**Architecture:** A strict **simulation / render split**. `src/sim/` contains the entire game
simulation and imports *nothing* from Phaser — no `Date.now`, no `Math.random`, no DOM. Phaser scenes
observe sim state and draw it. This is the single most load-bearing decision in the document: it is
what makes the game unit-testable at all, and it comes directly from the vault as a blocker.

**Tech stack:** Phaser 4.2.1 · TypeScript 7 · Vite 8 · vitest · @playwright/test · Tiled · fal.ai via `genmedia`.

---

## The phases

| # | Phase | Document | Gates on | Status |
|---|---|---|---|---|
| 1 | Boot | [phase-01-boot.md](prd/phase-01-boot.md) | — | ✅ **done** 2026-08-05 |
| 2 | Player controller + Character Playground | [phase-02-player.md](prd/phase-02-player.md) | 1 | ✅ **done** 2026-08-06 |
| 3 | Tiled → Phaser tilemap + Element Editor | [phase-03-tilemap.md](prd/phase-03-tilemap.md) | 2 | ✅ **done** 2026-08-07 |
| 4 | fal art production + Character Gym | [phase-04-art.md](prd/phase-04-art.md) | **3** (grid size) | ⚠️ **merged 2026-08-09 with known debt** — approved and merged while **reported failing**. **4.27 CLOSED 2026-08-27 by Phase 10 (owner ruling A).** It was open on the *wiring*, not the gate: `tools/gen/anchorGate.mjs` (**G1 — anchor contact geometry**) was written in Phase 5, worked, named 4.27 in its own header and caught a real defect on the first new art it saw — and nothing re-ran it. `tools/gen/anchorAudit.mjs` now runs G1 from the modules that READ an anchor: `build-assets.mjs` (covering every `assets:build*` path) and `submit-clips.mjs` (the SPEND point). Wiring it to the `assets:build` script first was itself wrong — `build-assets-all.mjs` spawns `build-assets.mjs` directly and bypassed it, re-creating the exact shape that made 4.27 open. Run: **4 PASS, 0 FAIL, 0 ABSENT**; red-proved (a floating-foot anchor fails before a byte of sheet is packed). ⚠️ **4.10 and 4.12 were recorded here as "closed in Phase 5" and that was wrong for both** — found by criterion 10.11, which exists to check prior phases' claims rather than repeat them. **4.12 is now CLOSED** with the deliberate-removal run *(C1)* it had been owed since Phase 4 (`tests/unit/find-source-refusal.test.ts`, red-proved by making `findSource` substitute rather than throw). **4.10 is SUPERSEDED, not closed**: `gateReachBand` is still called only from `selfTest()` and unit fixtures, but `gateReachWindow` (G5) does the same job better and IS wired into `sheetGates.mjs`. See [qa/phase-10-ship.md § 10.11](qa/phase-10-ship.md). **4.16 closed in Phase 6**, **4.2b closed 2026-08-16 by owner amendment** — ceiling raised to $50. Triage: [qa/phase-06-hud.md §Session 2](qa/phase-06-hud.md) |
| 5 | Enemies, hazards, combat + Enemy Gym | [phase-05-combat.md](prd/phase-05-combat.md) | **2** (tick contract) | ✅ **done** 2026-08-15 |
| 6 | Collectibles, HUD, steampunk UI chrome | [phase-06-hud.md](prd/phase-06-hud.md) | 4, 5 | ✅ **done** 2026-08-16 |
| 7 | Audio | [phase-07-audio.md](prd/phase-07-audio.md) | 5 | ✅ **done** 2026-08-16 |
| 8 | Level design and progression | [phase-08-levels.md](prd/phase-08-levels.md) | 3, 5, 6 | ✅ **done** 2026-08-18 |
| 9 | Polish, juice, particles | [phase-09-polish.md](prd/phase-09-polish.md) | 8 | ✅ **done** 2026-08-24 — merged 2026-08-19 on a verbal report the records did not corroborate; the owner round it was owed ran 2026-08-24. Six briefs (A-then-B, findings withheld) found and fixed **two real defects** — 9.2 had no gate for its own criterion, and a selector promised a tail its assertion rejects — refuted one construction by execution, and closed 9.7 with 14 unit families and nine e2e mutations each watched red. **9.5 was owner-amended** to the worst steady-state frame after the Codex review blocked a *“PASS, qualified”*; the combat path is now **measured** (`3d7c55f`); **no bound exists, and none is proposed** — but ⚠️ *"or will"* was over-claimed and is withdrawn. The 2026-08-25 session first concluded the catch-up spike *"does not occur"*; a re-measurement the same day, after the §10a perf briefs showed the mutation was ~4x too small, produced **296 two-tick frames in 3000** at a 150 ms block and reached the cap branch with smoothing off. It occurs. What blocks a criterion now is **attribution** — only an INJECTED main-thread block produces it, and an injected block is not the code under test, so a bound it reddens names the amplifier. ⚠️ *"a block is not a property of the game"* was the first wording and is **withdrawn** (Codex impl review): update/render work and GC are main-thread work the game causes. See `ENGINE-NOTES.md § TimeStep and delta`. **D8 fixed as an owner-approved balance change.** Owed forward, restated 2026-08-25 after checking each: the `phase-09-perf.spec.ts` split **did NOT happen** — it is still one `test()`, and `expect.soft` landed instead, with the spec itself recording full independence as unachievable (`:144-147`) · D9's `run: 8` wait **landed** · 9.3's scan bypasses: **D14 is CLOSED**, D4, S3-1 and S5-6 remain stated narrowings. See [qa/phase-09-polish.md § The close round](qa/phase-09-polish.md) |
| 10 | Build and ship | [phase-10-ship.md](prd/phase-10-ship.md) | everything | ✅ **DONE 2026-08-27 — 15 of 15 criteria PASS, live in production.** [steampunk-platformer-2n08tumsc-rois-projects-f9d9895d.vercel.app](https://steampunk-platformer-2n08tumsc-rois-projects-f9d9895d.vercel.app). **10.6 closed against a real Vercel edge response** — all five declared headers on four paths including a 404, every quoted CSP keyword intact. **10.12 closed by the owner playing all five levels to the exit**, which also closed **2.8**, carried open since Phase 2. The phase also closed **4.27** (wired, red-proved, at the spend point) and **4.12**, and dispositioned **4.10** as superseded. 🔴 **Two defects were found by PLAYING the shipped build and by nothing else**: `FOLLOW_LERP` was applied per RENDERED frame, making the camera 4x less responsive at 60 Hz than on the 240 Hz box it was tuned on; and `pixelArt` never governed the canvas→screen resample, so a fractional window scale dropped pixel columns whose positions moved as the world scrolled. Both reported in the same five words. **The general lesson: anything the ENGINE applies per rendered frame, or per presented pixel, sits outside this project's tick rule — which is written about `src/sim/`. The principle was never narrower than the rule; the rule's wording was.** ⚠️ **A bare `vercel deploy` targets PRODUCTION on this project** (no git integration) — always `--target=preview`. ⚠️ `.vercelignore` uses gitignore syntax, and an unanchored `assets/` removed the game's ART from the build box while every local gate stayed green. Both Codex reviews ran: the plan review **did not converge** (5 rounds, all REVISE, at `MAX_ROUNDS`); the implementation review returned **REVISE with 2 CRITICAL** on a diff that had already passed six agents and twelve briefs — one broke the dev-seam gate, which was a pad-able count. **Outstanding, non-blocking:** the rollback is confirmed but NOT rehearsed. Everything in [qa/phase-10-ship.md](qa/phase-10-ship.md), including the §7 ten-phase retrospective and the QA gate's own recorded defect (its worktrees were created at `main`). |

| 11 | Welcome screen and volume repair | [phase-11-welcome.md](prd/phase-11-welcome.md) | 8 (the level menu it routes into), 10 | ✅ **DONE 2026-08-29**, merged from `phase-11-welcome`. Two tasks and a defect the owner found by playing. **The volume bug's root cause was proved by measurement, not inferred**: Phaser indexes registered keys by the legacy `event.keyCode`, which a layout may reassign for PUNCTUATION but not for LETTERS — so a press carrying the WRONG `code` with keyCode 219 changed the volume while the RIGHT `code` carrying keyCode 186 did nothing. That is the reported `M`-works/brackets-dead split exactly, and every existing audio spec was green because it only ever pressed a US-layout key. Now dispatched on `event.code`, owner-confirmed on **both** the Hebrew and the English layout. **The welcome screen is a parallel overlay that PAUSES `Game`**, not a scene boot routes into: `ready` is published only by `GameScene.create()` and 32 spec files assert `sceneKey === 'Game'`. Pausing also closes the ESC/DEV-key leak and the SPACE-jump latch for free, because `Systems.canInput()` puts PAUSED outside its accepted range. Redesigned mid-phase on the owner's word to a single static fal plate under a full-width band, with ENTER to the level menu as the only way in. 🔴 **And the owner's playtest broke 11.4**: at volume 50 the game was barely audible. `MIX_DB` was applied to peak-normalised WAV cues but to raw OGG beds — one column, two units — and with a 19 dB crest factor the beds shipped ~25 dB under. Beds now mix by measured RMS (**+12.05 dB**); the gate that was green throughout is replaced, not re-bounded. Codex plan review converged in **5 rounds** (22 findings), the implementation review in **5 more** (10 findings), all applied. See [qa/phase-11-welcome.md](qa/phase-11-welcome.md) |
| 12 | Touch and responsive support | [phase-12-touch.md](prd/phase-12-touch.md) | 8 (the level menu it adds a touch route to), 11 (the welcome screen it must be tappable through) | ✅ **DONE 2026-09-03 — 24 of 25 criteria PASS, and the 25th is ACCEPTED OPEN by owner decision.** Merged 2026-09-01 (`9eba673`), closed out on `phase-12-closeout` and live in production. 🔴 **CLAUDE.md §3 says a phase with a failing criterion is reported failing; the owner overrode that explicitly for 12.23 and the override is recorded rather than dissolved — this phase ships by decision, not by convergence.** 12.13, 12.14 and 12.14b closed on the owner's device against the branch preview; 12.19 and 12.21 closed by this session. 22 of 25 PASS (12.14b was added as a row that had never existed). **12.19 and 12.21 now PASS**; **12.23 is NOT MET at the owner's three-round cap and is ACCEPTED OPEN by owner decision 2026-09-03** — the phase is accepted with the criterion open rather than the cap lifted, which is a decision and not a pass; — rounds 21, 22 and 23 all returned `VERDICT: REVISE`, every finding applied, and each round found a real defect rather than stalling; **12.13, 12.14 and 12.14b PASS on the owner's device 2026-09-03** — four gestures, six glyphs and two hazard plates in one trip, reported as *"I played and it worked as expected"*; one sentence for three criteria, recorded as what it is. **`PLATE_ALPHA` stays at 0.9**, so the number does not come back down. 12.14 has no automated cover and is not getting any — the contrast gate was deleted, not failed, and rebuilding it after seeing the art is the post-data selection this phase kept catching. Close-out regression: unit **3146/3146**, sim-isolated 3133+13 skipped, e2e **236/236** across all seven projects, build + `verify-dist` ok. 🔴 **Round 23 is the one worth remembering**: three mutations in a row (M115, M117, M118) each defeated a gate over the SHAPE of the audition template's concatenation, the last with `.slice(0, 0)` on a real read — **a regex cannot tell a read from a discarded read**, so the concatenation moved to `tools/gen/auditionDocument.mjs` where a test just runs it. The matrix carries **122 rows**, a figure this session had to correct three times. Original state below. **12.24 closed 2026-09-02**: three preview rounds on the owner's phone, each producing specific defects against screens reached by touch. 🔴 **Still open, and each for its own reason — see [qa/phase-12-touch.md](qa/phase-12-touch.md):** **12.13** the gesture checks themselves (drag off the edge, pinch, double-tap) have never been run, though both rotate-gate defects the hands-on passes DID find are fixed with e2e reproductions watched red · **12.14** the per-stroke contrast gate is **deleted, not failing** — the 2026-08-31 plate redesign put verdigris in every recess, so the ink mask stopped being the mark and read 12–37 "strokes" per face where six had 1–4; rebuilding the statistic after seeing the art it would judge is the post-data selection this phase kept catching, so the criterion rests on a hands-on pass and `ui-ux-tester`, neither of which has run against these bytes · **12.19** thirteen of the 92 mutation rows red nothing · **12.23** seven Codex implementation rounds (14–20) all returned `VERDICT: REVISE` with every finding applied, and the row's own standard is that an executed review with an unresolved verdict is NOT MET. The mobile-polish session's review returned REVISE too. **A phase with an open criterion is not done — CLAUDE.md §3**, and the owner ruled it shipped rather than clean. Phase 13 built on it and is done. On-screen controls, multi-touch, and a responsive layout so the game is playable on a phone. **The Codex plan review's first blocker was that a touch player cannot START the game**: all three terminal screens are keyboard-only (`TitleScene.ts:333-335`, `LevelSelectScene.ts:145-167`, `gameComplete.ts:119-135`), so in-play controls alone would have shipped a phone build nobody could reach — the three screens are in scope as a consequence of the goal. The design rests on one measurement: `FIT` holds the backing store at 1920×1080 at every viewport, so a 160 game px button is **55.6 CSS px** at the worst in-scope viewport (iPhone SE landscape, scale 0.347) and **32.5 CSS px** at phone portrait (0.203), where a legal 44 px target would cost a fifth of the play area per button — hence a rotate prompt for phone portrait, with tablet portrait playable. Plan review converged at round 4 of 5: **24 findings, 5 BLOCKER, every one applied**. Two more would each have cost a build — `attachHud` runs BEFORE `UIScene.create()`, and a hardcoded plate dimension was the inference `FAL-MODELS.md:115-122` forbids, written twice. Spend against the new `$5` touch-UI ceiling. See [reviews/phase-12-touch-plan.md](reviews/phase-12-touch-plan.md) |
| 13 | Mobile polish and the filled view | [qa/session-mobile-polish.md](qa/session-mobile-polish.md) + [round 2 & 3](qa/session-mobile-polish-02-device-report.md) | 12 | ✅ **DONE 2026-09-02**, merged (`5447c8a`) and live at [steampunk-platformer-jet.vercel.app](https://steampunk-platformer-jet.vercel.app). Six items the owner reported from a real device, then three further device rounds. ⚠️ **No numbered gate of its own** — it was scoped as a polish pass on shipped work, not a phase, so "done" here means every reported item fixed and mutation-proved, not 24 criteria closed. **Item 6 shipped TWICE**: `Phaser.Scale.EXPAND`'s only clamp is `scale.min`/`max`, which `ScaleManager` feeds to `displaySize` — the CSS style size — so it drew a **1920 CSS px** canvas into a 1040 px viewport; `FIT` stays and `src/game/viewSize.ts` makes the game size a function of the viewport. **The world contract moved with it**: 1920×1080 is now the design view and the guaranteed minimum, height pinned, width up to `MAX_GAME_WIDTH`. 🔴 **Three defects were invisible to gates that all passed, and each names the reason.** The touch controls sat 19–24 CSS px from the edge, inside Android's back-gesture strip, while every assertion about them was in GAME pixels. The gear counter was wrong three times because `TextMetrics.fontSize` is `ascent + descent` — the box height, not the font size — and Phaser measures the style's test string `|MÉqgy`, not the digits; **M129 reproduces the owner's photograph to the tenth of a pixel**, 92.4 against 88.0. And removing the welcome screen's audio line was a LAYOUT change: the four row fractions two adversarial briefs tuned are indexed positionally, so three rows on the first three give margins of 0.120 against 0.211. M95–M134 all applied and reverted with C12 verification. Final: unit **3126/0**, sim-isolated 3113+13 skipped, e2e **229/0** across six projects, build + verify-dist ok. **Outstanding:** the hazard-visibility pass item 3's abandoned occlusion bound owes — the level-01 sentry behind the pause plate, the level-04 goal under the jump plate. |
| 14 | The expansion: 15 levels, three worlds, new moves | [phase-14-expansion.md](prd/phase-14-expansion.md) | 8, 12 | 🚧 **in progress** (started 2026-12-21, branch `game-expansion`) |

### Phase dependency notes

- **Phase 3 blocks Phase 4** — the tile grid cell size must be published before art is generated
  against it.
- **Phase 2 blocks Phase 5** — combat timing is expressed in the tick contract from Phase 2.
- **Phase 4's 4a blocks 4b** — the hero-asset readability check gates the batch spend.
- **Phases 7 and 9 are independent** of each other and could swap if needed.
- 🟢 **The perf-gate session between Phase 8 and Phase 9 RAN on 2026-08-18. Both gates are
  repaired and Phase 9 is unblocked.** Full evidence:
  [qa/session-bugfix-perf-gates.md](qa/session-bugfix-perf-gates.md).
    - **Criterion 7.7** — `MAX_AUDIO_FRAME_LOSS_RATIO` 1.15 → **1.05**, on a per-pair median with
      AB/BA ordering and `PAIRS` 3 → 10. Clean 0.9927–1.0022 against a mutated 1.0915–1.0961. Stated
      floor: it resolves about half the 30 ms/cue mutation, ~15 ms per cue.
    - **Criterion 6.9** — `MAX_HUD_GPU_RATIO` **deleted**, not retuned: the completed scrim sweep
      showed clean runs reaching 1.692 while TWO full-screen scrims read 1.665 and FIVE read 1.678.
      It does not order its own mutation at any bound. `MAX_HUD_GPU_DELTA_MS = 0.2` replaces it —
      still a GPU statistic, paired, in milliseconds. Stated floor: six or more scrims reliably,
      three to five borderline, one or two not at all.
    - 🔴 **Both mutations are now COMMITTED** (`PERF_MUTATION=cue-stall` / `=scrimN`), paying the
      uncommitted-mutation debt [qa/session-gate-defects.md](qa/session-gate-defects.md) recorded.
    - 🔴 **The held-out discipline caught an overfit on BOTH gates** — a bound chosen from the
      selection runs false-redded on the first run that had no say in the choice, twice. Choosing and
      proving a perf bound on the same data is now a named trap in
      [TESTING-RULES.md](TESTING-RULES.md).
- **Phase 5 onward runs `voltagent-qa-sec:performance-engineer`**; **Phase 6 onward runs
  `voltagent-qa-sec:ui-ux-tester`** and, for its WCAG criterion,
  `voltagent-qa-sec:accessibility-tester`; **Phase 10 additionally runs
  `voltagent-qa-sec:security-auditor`**. See [§ The QA agent protocol](#the-qa-agent-protocol).

---

## Global Constraints

Every task in every phase inherits these. Copied verbatim from the locked decisions.

- **Dependencies are frozen at:** runtime `phaser@4.2.1`; dev `vite`, `typescript`, `vitest`,
  `@playwright/test`. **Anything else requires explicit approval — STOP and ask.**
- **`src/sim/` imports nothing from Phaser.** Mechanical test: the sim test suite must run with Phaser
  uninstalled. *(LESSONS-APPLIED 1.1, blocker)*
- **Every duration is an integer count of 60 Hz ticks. Every distance is pixels.** Never a float of
  seconds, never a `deltaTime` multiply inside the sim. *(2.1, blocker)*
- ~~No source file exceeds 400 lines~~ — **removed 2026-12-21 by owner decision**; no file-length limit.
- **Grey-box before art.** No fal spend on a feature whose mechanics are not already playable.
- **All art via `genmedia`**, following [STYLE.md](STYLE.md). Zero tutorial assets, zero stock assets.
- **Before any phase that generates, re-read [FAL-MODELS.md](FAL-MODELS.md)** — every endpoint's
  schema, price and gotchas — **and re-run `genmedia schema` on the endpoints it names.** A schema in
  a document is a snapshot; upstream endpoints change under us.
- **Every generation logged** to [GENERATION-LOG.md](GENERATION-LOG.md): model, prompt, seed, cost,
  path, kept/discarded.
- **The fal art-spend ceiling is `$60`**, raised from `$55` by owner decision on **2026-08-29**,
  which also settled the `$55.50` overrun `GENERATION-LOG.md` had recorded as unresolved for three
  sessions — every earlier overrun was cleared by an explicit decision but **no replacement figure
  had ever been named**, and a ceiling a document invents is a limit nobody set. It was raised from
  `$25` by owner amendment on 2026-08-16 after
  Phase 4 came in at `$31.39` against an estimate that `genmedia pricing` had understated by ~21×,
  and reconciled to `$55` by owner decision on 2026-08-20. This line said `$50` and
  `GENERATION-LOG.md` said `$55` for four days; the gate-entry session found the contradiction,
  refused to pick a winner, and the owner settled it. **`GENERATION-LOG.md`'s running total is the
  live figure; this line is the ceiling it is measured against, and they must agree.**
  **The ceiling is not the whole rule.** Phase 4 had a ceiling and overran it anyway, because 22
  clips ran before anyone read an invoice: **read the invoice before the next batch, not after it.**
  The ceiling bounds the damage; the ordering is what makes the bound reachable. This is the *art*
  ceiling — a new medium (audio, Phase 7) needs its own number set before its first real batch.
- **The fal touch-UI-spend ceiling is `$5`**, set by owner decision on **2026-08-29 before Phase
  12's first generation** — the ordering Phase 7 established and the half of 4.2b no ceiling alone
  can fix. A separate number from the art ceiling because it funds a separate deliverable, by owner
  instruction, even though the endpoint is the same `nano-banana-pro` stills the art ceiling covers.
  One 1:1 2K plate is `$0.15`, so `$5` buys **33 takes** against a realistic need of one plus
  retries. **Running total: `$2.10`** — **fourteen** takes, eight whole-plate on `nano-banana-pro` and
  six single-cell on `nano-banana-pro/edit`. Adopted: **`01a058ef-d51e-7ae0-a19e-0fabacfcb9df`**,
  the redesigned plate, and it is the source of all six shipped faces. The other thirteen are
  superseded or rejected and ship nothing — including three single-cell re-shoots that had been
  adopted for one day, because the owner redesigned the whole plate on 2026-08-31. See
  [generations/phase-12-touch-plate.md](generations/phase-12-touch-plate.md). As with the other two, `GENERATION-LOG.md`'s figure is live
  and this line is the ceiling it is measured against; they must agree.
- **The fal audio-spend ceiling is `$5`**, set by owner decision on 2026-08-16 **before Phase 7's
  first generation** — which is the half of 4.2b that no ceiling could fix. It is a separate number
  from the art ceiling because audio is a separate medium, and it is deliberately generous: both
  Phase 7 endpoints price **flat per generation** (`$0.0206` SFX, `$0.0217` music), so `$5` buys
  ~240 generations against a realistic need of nine. **The ordering carries the rule, not the
  number** — probe one cue, read the invoice, batch, read the invoice again.
- **STOP and ask** before: any new dependency, deleting any file, any fal batch over 5 generations,
  or contradicting STYLE.md / PRD.md / LESSONS-APPLIED.md.
- **A phase with a failing or unrun criterion is reported failing.** Never as done.
- **Both Codex reviews are mandatory and neither may be skipped.** See below.

---

## The Codex review protocol

**Added 2026-08-05 by user decision.** Every phase is reviewed **twice** by Codex — once on the plan
before any code is written, and once on the implementation before the phase can be reported done.

Codex is an independent model with no memory of the conversation that produced the plan. That is the
entire point: it cannot inherit the assumption that made the mistake. This is the
`LESSONS-APPLIED` **A7** countermeasure applied at the model level rather than the prompt level — a
dedicated QA pass once returned 8/8 PASS on a diff an adversarial review then found three real
defects in.

### How to run it: the `codex` CLI, driven by `claudex-loop:codex-review`

🔴 **This section said `/codex:rescue`, *"never by calling the `codex` binary directly"*, and that
was wrong from 2026-08-27 onward — corrected 2026-09-02.** The `openai-codex` plugin is
**orphaned** on this machine (`~/.claude/plugins/cache/openai-codex/codex/1.0.6/.orphaned_at`,
2026-08-27T14:36:26Z); `/codex:rescue` is not in the available-skills list and cannot be invoked.
Every Phase 12 review was in fact run through the CLI, and
[reviews/phase-12-touch-plan.md](reviews/phase-12-touch-plan.md) records the exact invocation —
so the document has been describing a path nobody could take while the real one went unwritten.

**The supported path is `claudex-loop:codex-review`**, which drives the installed `codex` CLI
(`~/AppData/Local/Programs/OpenAI/Codex/bin/codex`). Owner instruction, 2026-09-02.

**One round per review** *(owner decision 2026-12-21)*. Run the review once, triage every finding
(applied, or rejected with a one-line reason), and the review is complete — whatever its verdict.
Do not `resume` the thread round after round chasing a PASS: Phases 10 and 12 spent 5 and 23 rounds
doing that. A second round is for a specific fix you want checked, not for convergence.

**What actually matters:**

| | |
|---|---|
| round 1 | `codex exec -s read-only --json … < /dev/null` — creates the thread; capture its `thread_id` |
| every later round | `codex exec resume "$THREAD_ID" -c sandbox_mode="read-only" --json …` |
| 🔴 `< /dev/null` | **mandatory.** `codex exec` reads stdin in addition to the prompt argument, so under a non-interactive driver it blocks forever |
| 🔴 `-c sandbox_mode=` on resume | **mandatory.** `resume` REJECTS `-s` (*"unexpected argument"*), and `~/.codex/config.toml` may default `sandbox_mode` to `danger-full-access` — which would let Codex WRITE files mid-review |
| model | from `~/.codex/config.toml` (`gpt-5.6-sol`, `model_reasoning_effort = "high"`). **Do not pin `-m`**: pinning a `gpt-5.x-codex` variant fails on ChatGPT-account auth |
| timeout | generous. Round 1 of the Phase 12 plan review was killed by a 15-minute ceiling with **zero output** and the ceiling was raised to 45. **A run that produces no verdict file and no `thread.started` line has FAILED, not converged.** |

⚠️ **Operational note — root-caused in Phase 1. Read this before running either review.**

Invocations fail with `CreateProcessAsUserW failed: 5 (Access is denied)` and report having read
**zero** files. Codex says so rather than inventing findings, which is the correct behaviour and is
exactly what to check for.

**This was first seen at Gate 7 and recorded here as "a retry succeeded". That was luck, not a fix.**
Phase 1 hit it twice in a row and diagnosed it: Codex's sandbox spawns its shell with a restricted
token, and the configured shell resolves to
`%LOCALAPPDATA%\Microsoft\WindowsApps\pwsh.exe` — a **Microsoft Store execution alias**, a zero-byte
reparse point that a restricted token cannot launch. There is no standalone PowerShell 7 on this
machine to fall back to. **It is permanent. Re-running does not fix it.**

**The fix — put this in every review prompt, both reviews, every phase:**

> On this machine your sandboxed shell cannot spawn any process (`CreateProcessAsUserW failed: 5`).
> Do NOT use the shell tool. Use the `node_repl` MCP tool with `fs.readFileSync` / `fs.readdirSync`
> for all file access. If that also fails, say so plainly and do not invent findings.

Verified: with that instruction Codex read every named file — including one outside the repository —
and returned grounded findings with correct file-and-line citations.

**Still binding:** do not accept a review that could not read the repository, and never record its
silence as a pass.

### Review 1 — the plan, before any code

Runs after vault-in and skill invocation, **before the first line of implementation.**

```
Review the plan in docs/prd/phase-NN-<name>.md against this
repository. Read first: docs/PRD.md (global constraints), docs/FAL-MODELS.md (if this phase
generates), docs/lessons/phase-NN-<name>.md (this phase's vault items) together with
docs/LESSONS-APPLIED.md (the root rule and §A/§B/§C, which bind every phase), docs/qa/ (one log
per phase — what earlier phases actually found), and docs/reviews/ (what earlier phases were
warned about).

Answer these, and only these:
1. Which deliverables in this phase's section 5 are NOT actually required by its section 1 goal?
2. Which acceptance criteria in its section 6 could pass while the feature is still broken?
3. Which cited vault item does the plan claim to satisfy but does not?
4. What does this phase depend on that no earlier phase actually produces?
5. What is the single most likely way this phase ships something subtly wrong?

Do not write code. Do not modify any files. Do not propose a redesign. Cite file and line for
every claim. Rank by severity. State plainly what you could not check.
```

Question 4 is the one that pays. At Gate 7 it found a Phase 4 gate that depended on data Phase 5
produces — a defect no consistency check would surface, because both documents were internally
correct.

### Review 2 — the implementation, in the QA gate

Runs on the phase's diff, after the phase's own tests are green and before it is reported done. It is
a numbered criterion in every phase's QA gate and carries the same weight as a failing test.

```
Review the diff of this phase against docs/prd/phase-NN-<name>.md
and docs/PRD.md. Compare against main.

Check specifically:
- Does src/sim/ import anything from Phaser, Date.now, Math.random, or the DOM? (blocker)
- Is any duration expressed as a float of seconds rather than an integer tick count? (blocker)
- Is any animation fps authored rather than derived as renderFrames x TICK_HZ / simTicks? (blocker)
- For each acceptance criterion in the phase's QA gate: does the code actually satisfy it, or
  only appear to?
- Which test would still pass if the behaviour it names were deleted?

Do not modify any files. Cite file and line for every finding. Rank by severity. State plainly
what you could not check.
```

### Recording the result

`codex exec` returns its report on stdout (and into `-o` if given); **nothing writes the file for you.** Save the
report verbatim to `docs/reviews/phase-NN-plan.md` or `phase-NN-impl.md`, then append the triage —
one line per finding, **applied** or **rejected with a reason**. The Gate 7 review file is the
template.

**Handling findings:** every one is either **applied**, or **recorded with a one-line reason for
rejecting it**. Silently ignoring a finding is not permitted — *(vault C11: record what you didn't
fix)*. If Codex and this PRD disagree on a **locked** decision, the PRD wins and the disagreement is
recorded; if they disagree on anything else, ask.

**Preserve the reviewer's own "could not check" section.** A gate's blind spots are part of its
result *(vault 9.3)*, and Codex has real ones — it has no network access, so it cannot verify any
fal.ai price, schema or licence claim. Those are verified separately via `genmedia`, which makes the
two passes complementary rather than redundant. Say which is which.

**A phase is not done until review 2 has run and every finding is applied or recorded.**
The two reviews are distinct: review 1 asks *"is this the right thing to build?"*, review 2 asks
*"is this a correct build of it?"* Running only the second is the failure mode this protocol exists
to prevent.

Both reviews' outputs are committed under `docs/reviews/`, so a later phase can see what an earlier
one was warned about.

---

## The QA agent protocol

**Added 2026-08-07 by user decision.** Codex is not the only reviewer in a QA gate. Every phase's
gate has an **Owner** column, and most of its rows are owned by a subagent. Until now those owners
were bare nouns — `qa-expert`, `code-reviewer`, `perf` — that read as labels rather than as
instructions, and only one line in the whole repository (Phase 1's criterion 1.8) named a real
agent type. This section makes the column executable.

### Owner → what to actually do

⚠️ **The `voltagent-qa-sec` plugin is not installed on this machine** (checked 2026-12-21 against
`installed_plugins.json` and the agent list). The owner names stay as role labels so every earlier
gate still lints; each row says what to spawn instead.

| Owner in a gate | What it means |
|---|---|
| `voltagent-qa-sec:qa-expert` | a `general-purpose` subagent (`model: "sonnet"`) briefed as a QA expert — the default owner for a measurable criterion |
| `voltagent-qa-sec:code-reviewer` | the `senior-code-reviewer` agent — diff review, adversarial pass *(Phase 1 precedent, [qa/phase-01-boot.md](qa/phase-01-boot.md) 1.8)* |
| `voltagent-qa-sec:performance-engineer` | a `general-purpose` subagent briefed as a performance engineer — frame budget, worst-case load. Phase 5 onward |
| `voltagent-qa-sec:ui-ux-tester` | a `general-purpose` subagent briefed as a UI/UX tester, driving the game with `playwright-cli`. Phase 6 onward |
| `voltagent-qa-sec:accessibility-tester` | a `general-purpose` subagent briefed as an accessibility tester — WCAG claims only. Phase 6's contrast criterion |
| `voltagent-qa-sec:security-auditor` | a `general-purpose` subagent with the `security-review` skill — Phase 10's CSP and secret-scan criteria |
| `codex` | the `codex` CLI via `claudex-loop:codex-review`, per [§ The Codex review protocol](#the-codex-review-protocol) above. ⚠️ **Not `/codex:rescue`** — that plugin is orphaned on this machine |
| `e2e` | **not an agent.** `npm run test:e2e`; specs authored with `e2e-playwright-testing` |
| `play` | **not an agent.** Human hands-on, driven and screenshotted with `playwright-cli` |
| `—` | **no owner.** Command output, a `wc -l` sweep, or a doc review |

`e2e` and `play` are deliberately not agent rows. A spec file is evidence a machine produced; an
agent asserting the spec would pass is not. And `play` exists because some criteria — *does this
feel weighty*, *is there a third leg* — are human judgements no agent can stand in for *(vault C4)*.

### The rules

- **An owner is an instruction, not a label.** A criterion owned by an agent is **unrun** until
  that agent has run against it. Per Global Constraints, a phase with an unrun criterion is
  reported failing — never as done.
- **One brief per agent-owned gate**, and it includes the adversarial question *"how could this
  pass while the feature is broken?"* (question 3 below). The A7 two-separate-briefs rule was
  removed by owner decision 2026-12-21; earlier phases' `×2` rows are historical.
- **Every finding is applied, or recorded with a one-line reason for rejecting it** *(vault C11)* —
  the identical rule the Codex reviews carry. Silently dropping one is not permitted.
- **Findings land in the phase's own QA log**, [`docs/qa/phase-NN-<slug>.md`](qa/), in the
  findings-table format Phase 1 already established. Do not invent a new file: that log and
  `docs/reviews/` — which stays exclusively Codex's, one plan/impl pair per phase — are the only
  two destinations.
- **Preserve the agent's own "could not check" section** *(vault 9.3)*. A gate's blind spots are
  part of its result. An agent that reports none has almost certainly not looked for them.
- **An agent may not turn its own criterion green from reasoning alone.** It must cite command
  output, a file and line, or a screenshot. A subagent's summary is a claim, not evidence — and a
  subagent that reports a criterion passing without citing what it ran has reported nothing.
- **Re-verify locally what an agent could not run.** Same standing rule as Codex: agent findings
  are file-evidence until a command in this repository confirms them.

### The brief

One base brief covers every agent owner. Fill in the phase, the owner, and its criteria; the
closing paragraph is fixed and matches the Codex prompts deliberately.

```
Review docs/prd/phase-NN-<name>.md, section 6 (QA gate). You own criteria: <list>.

Read first: docs/PRD.md (Global Constraints + this protocol), docs/lessons/phase-NN-<name>.md
(this phase's vault items) together with docs/LESSONS-APPLIED.md (the root rule and §A/§B/§C,
which bind every phase), docs/qa/ (one log per phase — what earlier phases already measured;
check here before re-measuring anything), and docs/reviews/ (what earlier phases were warned
about).

For each criterion you own, answer separately:
1. Does the code actually satisfy it, or only appear to?
2. What did you run, read, or measure to know that? Quote it.
3. Would this criterion still pass if the behaviour it names were deleted?

Do not modify any files. Cite file and line for every claim. Rank by severity. State plainly
what you could not check.
```

**Per-owner additions** to the base brief:

| Owner | Add to the brief |
|---|---|
| `code-reviewer` | *"Also: is any file hard to read because of its size or mixed concerns?"* |
| `performance-engineer` | *"Measure under the worst case this phase can produce, not the typical case. Distinguish 'fast' from 'not drawing' — a frame-rate number that cannot tell those apart is not a measurement (vault 9.4)."* |
| `ui-ux-tester` | *"Drive the running game with `playwright-cli`; screenshot what you assert."* |
| `accessibility-tester` | *"Name the WCAG success criterion and level for every claim. Measure the contrast ratio; do not estimate it."* |
| `security-auditor` | *"Verify against the production build and the production header config, never the dev server."* |

### Where this sits in the phase

The QA gate is one step, and it contains both reviewer kinds:

> vault-in → invoke §2 skills → **Codex plan review** → build → **QA gate: agent owners (×2 briefs
> each) + Codex implementation review** → vault-out → STOP for approval

Run the agent owners **before** the Codex implementation review. Codex reviews the diff as it will
be reported, and applying an agent's findings changes that diff.

---

## File structure

Locked now so decomposition decisions are not made ad hoc later.

```
src/
  main.ts                     entry point; boots Phaser, nothing else
  game/
    config.ts                 GameConfig: renderer, scale, pixelArt, FPS
    constants.ts              TICK_HZ, TILE_SIZE, world constants
    frameClock.ts             real ms → whole ticks; the only clock the sim sees
    assetCatalog.ts           public/assets/index.json load + validation
  sim/                        ← ZERO Phaser imports, ZERO clock, ZERO Math.random
    tick.ts                   numbered tick step order; the contract
    player.ts                 movement state machine
    input.ts                  input snapshot + consumption
    derived.ts                knobs → readable feel metrics (jump height, apex…)
    rng.ts                    seeded xorshift32
    combat.ts                 (Phase 5) hit windows, damage, knockback
    progress.ts               (Phase 8) level completion, save state
    types.ts
  scenes/
    BootScene.ts              asset load + refuse-to-route gate
    GameScene.ts              production play scene
    UIScene.ts                (Phase 6) HUD, parallel scene
    PlaygroundScene.ts        DEV ONLY — movement feel tuning
    GymScene.ts               DEV ONLY — asset registration, bounds, frames
    ElementEditorScene.ts     DEV ONLY — tile collision strips
  render/
    playerView.ts             sim state → sprite; no game logic
    cameraRig.ts              follow, bounds, zoom
    hud.ts                    (Phase 6)
  debug/
    globals.ts                window.__game; dev build only, stripped from dist
tests/
  unit/                       vitest; sim only
  e2e/                        @playwright/test; one spec per phase
tools/
  gen/                        tracked fal generation + frame-pick scripts
public/assets/
  index.json                  the asset catalog
  levels/                     Tiled .tmj sources, SHIPPED VERBATIM
docs/
  PRD.md                      this file — the spine
  prd/                        one document per phase
  lessons/                    one vault-in checklist per phase
  qa/                         one QA log per phase
  generations/                one fal generation log per gate group
  reviews/                    Codex review outputs, one pair per phase
  FAL-MODELS.md               every fal endpoint: schema, price, gotchas
  STYLE.md  ASSET-PIPELINE.md  SOURCE-ANALYSIS.md
  LESSONS-APPLIED.md  QA-LOG.md  index + cross-phase entries
  GENERATION-LOG.md
```

---

## The `window.__game` surface

Fixed in Phase 1, because every later e2e spec depends on it. Read-only, dev build only, stripped
from `dist/` — and Phase 10 verifies its absence.

```ts
{ sceneKey: string; tick: number; player: { x, y, vx, vy, state } | null;
  score: number; health: number; levelId: string | null;
  ready: boolean; bootError: string | null }
```

**`ready` and `bootError` were added in Phase 1**, which is the phase this document says fixes the
surface. Codex reviewed the original seven fields against Phases 5, 6 and 8, ruled both additions
necessary and no others justified. They exist because there is deliberately no loader timeout
*(vault 1.4)*: without them a successful boot, a refused boot and an infinite hang are
indistinguishable — all three sit in the Boot scene — so the phase's own QA gate could not fail.
`ready` is the positive terminal condition every e2e spec waits on instead of sleeping; `bootError`
is the negative one. See [reviews/phase-01-plan.md](reviews/phase-01-plan.md) F1/F6/F12.

The surface is **read-only and live**: installed with `Object.defineProperty(window, '__game', { get })`
and no setter, each read returning a frozen copy of current state. Not an object assigned once, which
would go stale and let a spec asserting `tick === 0` pass forever.

**`window.__phaserGame` is a second dev-only handle, and is not part of this surface.** It exposes
the `Phaser.Game` instance so e2e can restart the Boot scene, and so a spec can assert the *drawn*
object tracks the sim. Phase 2 needed the latter: deleting `renderPlayer()` left every test green,
because everything else reads `__game`, which the scene writes directly. It carries no state of its
own, so it does not widen the eight-field closure — but it is dev-only under the same rule, and
Phase 10 verifies its absence from `dist/` alongside `__game`.
