# CLAUDE.md

Guidance for Claude Code in this repository. The previous, much longer version (with the history
behind each rule) is kept at [docs/handoff/claude-md-before-2026-12-21.md](docs/handoff/claude-md-before-2026-12-21.md).

# Steampunk Platformer

A browser platformer in a Victorian industrial steampunk style, with all art generated through fal.ai.
It shipped five levels over Phases 1–13. **Phase 14** grows it to 15 levels across three worlds, with
new moves, new level pieces, a flying enemy and a boss
([docs/prd/phase-14-expansion.md](docs/prd/phase-14-expansion.md)).

**Phaser 4.2.1 · TypeScript 7 · Vite 8 · vitest · @playwright/test · Tiled · fal.ai via `genmedia`**

- **What is done:** [PRD.md § The phases](docs/PRD.md#the-phases).
- **Resuming work:** start at [HANDOFF.md](docs/HANDOFF.md).
- **Platform:** Windows. The default shell is PowerShell; the Bash tool takes POSIX syntax.

**The world contract** (`src/game/constants.ts` is the authority, not prose):
- 96 px grid, camera zoom 1.
- 1080 px view height, always. The width follows the viewport's aspect, from 1920 up to
  `MAX_GAME_WIDTH`, through `src/game/viewSize.ts`.
- Do not use `Phaser.Scale.EXPAND`. `viewSize.ts` explains why.
- The character is 132 × 288 px at `RENDER_SCALE` 6, and `PLAYER_BOX` is 22 × 48 sim units.
- `tests/unit/tilemap-data.test.ts` pins all of this.

## 1. Commands

```bash
npm run dev                # Vite dev server on :5173
npm run build              # tsc --noEmit && vite build && tools/gen/verify-dist.mjs
npm run typecheck          # tsc --noEmit — fastest full check
npm test                   # vitest run (unit)
npm run test:e2e           # Playwright (run per project: --project=<name>; a whole-suite run can hang)
npm run test:sim-isolated  # unit suite with Phaser uninstalled; if interrupted: npm i phaser@4.2.1 --save-exact
```

- **Levels:** `tools/gen/make-levels.mjs` turns `tools/gen/levels/level-NN.mjs` into `public/assets/levels/*.tmj`.
- **Assets:** the `assets:*` scripts. See [ASSET-PIPELINE.md](docs/ASSET-PIPELINE.md).
- ⚠️ **`git worktree remove` deletes through a `node_modules` junction.** Delete the junction first,
  or run `npm ci` afterwards.

## 2. Architecture

- **`src/sim/` is the simulation.** It is pure and deterministic, and it is a function of `(state, input)`.
  - It never imports Phaser, reads a clock, calls `Math.random` or touches the DOM.
  - It uses no Arcade Physics: collision is our own code.
  - `sim-boundary.test.ts` and `test:sim-isolated` enforce this.
- **`src/game/frameClock.ts` is the seam.** Real milliseconds become whole 60 Hz ticks here, capped at
  `MAX_TICKS_PER_FRAME`.
- **`src/render/` turns sim state into draw decisions.** Its functions do not use the engine; the
  scenes apply the result.
  - Every module here needs a **draw-path gate** that proves a scene consumes it. Phase 9 shipped
    221 lines that nothing drew. The shapes to copy are `enemy-feedback.test.ts` (behavioural,
    preferred) and `effects-draw-path.test.ts`.
- **`src/game/tilemap.ts` turns a Tiled `.tmj` file into plain data.**
  - Collision comes from an object layer of rectangles with a `solid` property, never from tile names.
  - Never resolve a layer or tileset by NAME: take the first of each.
- **`src/scenes/` is the only place Phaser lives.**
  - Dev-only scenes (`PlaygroundScene`, `ElementEditorScene`, `GymScene`) are guarded with
    `import.meta.env.DEV` where they are created and everywhere they are named.
  - `verify-dist.mjs` fails the build if any dev-only scene or debug symbol reaches `dist/`.
- **The tick contract.** `src/sim/tick.ts` holds a numbered step order and is authoritative. **Read
  its header before changing `src/sim/`.**
  - Add a new step as a LETTER between existing steps (9b, 9c, …). Never renumber.
  - Every new event edge goes in `TickEvents`. It is gated reflectively.
- **`window.__game`** is read-only and exists in the dev build only.
  - It is closed at the eight fields in `src/debug/globals.ts`. Adding a ninth is a STOP-and-ask.
  - e2e specs wait on its `ready` (or `bootError`), never on time.

## 3. Non-negotiables

- **Dependencies are frozen.**
  - Runtime: `phaser@4.2.1`, exact.
  - Dev: `vite`, `typescript`, `vitest`, `@playwright/test`, `@babel/parser` (exact, owner-approved).
  - Anything else: STOP and ask.
  - `typescript` (TS 7, the Go port) is not a usable parser.
- **A tween callback may not write sim-owned state, persisted progression or a next-tick flag.**
  - `BaseTween.destroy()` runs neither callback.
  - Passing sim state into a call is fine. Writing it is not.
  - Gated by `tween-sim-writes.test.ts`.
- **Every duration is an integer count of 60 Hz ticks, and every distance is in pixels.**
  - No float seconds and no `deltaTime` inside the sim.
  - Anything the ENGINE applies per rendered frame (lerps, resampling) must be frame-rate independent
    too. The owner plays at 60 Hz and the dev box runs at 240.
- **Grey-box before art.** No fal spend on a mechanic that is not already playable.
- **The art direction is locked.** `style-lock.test.ts` hashes STYLE.md §2, §4 and §5.
  - A red hash is an approval checkpoint. Never clear it by editing the hash.
- **The phase documents are linted.** `docs-contract.test.ts` reads the owner roster from PRD.md
  § The QA agent protocol, so add any new owner type there first.
- **Report a phase with a failing or unrun criterion as failing**, never as done.
- **STOP and ask before:**
  - adding a dependency;
  - deleting a file;
  - running a fal batch of more than 5 generations;
  - contradicting STYLE.md or PRD.md;
  - running `vercel deploy` without `--target=preview`. A bare deploy goes to PRODUCTION on this project.

## 4. Workflow

1. Plan in the phase document.
2. Run one Codex plan review.
3. Build, with tests beside the code.
4. Run the QA gate: the owners in each gate's Owner column, then one Codex implementation review.
5. Have the owner play it.
6. STOP for approval.

- **Gate owners.** Spawn the agents PRD.md § The QA agent protocol maps each owner to. The
  `voltagent-qa-sec` plugin is not installed, so the owners run as `general-purpose` or
  `senior-code-reviewer` subagents with one brief each.
- **Codex runs one round per review.** Use the `codex` CLI with `-s read-only` and `< /dev/null`.
  - Its sandbox cannot spawn processes here, so every prompt must tell it to read files through the
    `node_repl` MCP tool with `fs.readFileSync`.
  - Its findings are evidence from files only. Re-verify them locally.
- **Every finding** from an agent or from Codex is applied, or recorded with a one-line reason.
  - Agent findings go in `docs/qa/phase-NN-*.md`.
  - `docs/reviews/` is for Codex only.
- **Hands-on play finds what gates cannot.** Never report a "does it feel right" criterion as done on
  automated evidence alone.

## 5. Testing rules

The evidence for each rule is in [TESTING-RULES.md](docs/TESTING-RULES.md).

- **Make every gate fail before you trust it.**
  - Mutate the code it guards and watch the gate go red.
  - Confirm that the content changed AND the original count dropped by one.
  - Then confirm the mutation reverted.
  - A gate that cannot go red is decoration.
- **Read redness and greenness positively.**
  - Read the failing spec names and the TEST COUNT. A run that selected 0 tests exits 0.
  - Through a pipe, the exit code is `tail`'s.
- **Choose a perf bound on one set of runs and confirm it on a held-out set.**
  - If a statistic does not order its own mutation, replace the statistic instead of moving the bound.
  - SwiftShader inflates e2e milliseconds about 21×, so only interleaved A/B runs in the same session
    decide performance.
- **e2e specs:**
  - Run one Playwright run at a time, with nothing heavy beside it.
  - Kill dev servers by port before reporting done (`tools/dev/free-port.mjs`).
  - Assert the type before the value.
  - Assert WHICH tick, not that something exists.
  - Never use `waitForTimeout`.
  - Sample inside the page once per animation frame, and return an aggregate.
- **The suite runs on Chromium except for the narrow `webkit` project.** Keep that project green:
  iOS decodes no Ogg.
- **Vitest caches `?raw` glob fixtures.** Touch the test and its fixture before re-running a mutation.
- **The two Playwright skills do different jobs.** `playwright-cli` drives the running game, and
  `e2e-playwright-testing` authors specs.
- **A subagent's summary is a claim, not evidence.** Re-verify anything it could not run.

## 6. Where everything else lives

| Document | Read it when |
|---|---|
| [docs/HANDOFF.md](docs/HANDOFF.md) · [docs/handoff/](docs/handoff/) | resuming: where the last session stopped, and traps not visible in the code |
| [docs/PRD.md](docs/PRD.md) · `docs/prd/phase-NN-*.md` | once per session; then only the phase being executed |
| [docs/ENGINE-NOTES.md](docs/ENGINE-NOTES.md) | before touching a Phaser subsystem |
| [docs/TESTING-RULES.md](docs/TESTING-RULES.md) | before writing a gate |
| [docs/LESSONS-APPLIED.md](docs/LESSONS-APPLIED.md) · [docs/lessons/](docs/lessons/) | when a citation (1.3, C11…) is unfamiliar |
| [docs/QA-LOG.md](docs/QA-LOG.md) · [docs/qa/](docs/qa/) | before re-measuring anything. A done phase's log keeps its single `<!-- gate-verdicts -->` table between its phase and vault-out headings |
| [docs/reviews/](docs/reviews/) | before planning: what earlier phases were warned about |
| [docs/STYLE.md](docs/STYLE.md) · [docs/FAL-MODELS.md](docs/FAL-MODELS.md) · [docs/ASSET-PIPELINE.md](docs/ASSET-PIPELINE.md) · [docs/GENERATION-LOG.md](docs/GENERATION-LOG.md) | any art work. Re-run `genmedia schema`, because a documented schema is a snapshot |
