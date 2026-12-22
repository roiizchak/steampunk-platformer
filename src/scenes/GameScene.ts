import Phaser from 'phaser';
import { publishWorldState, updateDebugState } from '../debug/globals';
import { RENDER_SCALE } from '../game/constants';
import { drainTicks } from '../game/frameClock';
import type { LevelData } from '../game/tilemap';
import { followLerpForFrame } from '../render/cameraRig';
import { applyCameraRig } from './gameCamera';
import { attachTitle } from './gameTitle';
import { playerRenderDesc } from '../render/playerView';
import type { Point } from '../render/interpolate';
import {
  attachDevOverlays,
  type DevOverlays,
  helpLine,
  spawnFleetFixture,
  spawnLowHpFixture,
  startDevScene,
} from './gameDev';
import { EnemyLayer } from './enemyLayer';
import { PiecesLayer, addIntroSign } from './piecesLayer';
import { DashTrail } from './dashTrailLayer';
import { bindPlayerKeys, sampleHeldKeys, type HeldKeys } from './gameInput';
import { attachEffects, type EffectAttachment } from './gameEffects';
import { attachHud } from './gameHud';
import { createAudio, type AudioManager } from '../game/audio';
import { audioCues } from '../sim/audioCues';
import type { GearLayer } from './gearLayer';
import type { UIScene } from './UIScene';
import type { HelpBannerLayer } from './helpBannerLayer';
import { drawLevelLayer } from './gameLevelDraw';
import { assetCatalog, firstLevelId, openLevelSelect, pickLevel, worldOptionsFor } from './gameLevelPick';
import { runGoalFlow } from './gameComplete';
import { drawFrame } from './gameFrameDraw';
import { drawGoal } from './goalLayer';
import { createParallax, type ParallaxAttachment } from './gameParallax';
import { worldOfLevel } from './menuPages';
import { applyFeelVariant, registerAnimations } from './gamePlayerDraw';
import { createSnapshot } from '../sim/input';
import { createWorld } from '../sim/tick';
import { advanceSplit } from '../sim/advanceSplit';
import type { InputSnapshot, World } from '../sim/types';
import { devSeam } from '../debug/devSeam';

/**
 * The production play scene: it owns the clock, the keyboard, and the drawing. It owns no game
 * logic at all — every rule lives in `src/sim/`, and every render decision in
 * `src/render/playerView.ts` (vault 2.12).
 *
 * What this file is actually responsible for is the seam between real time and simulated time,
 * which is where vault 2.1 is won or lost. Phaser hands `update()` a millisecond delta; the sim
 * refuses to see one. The accumulator below is the only place the conversion happens.
 */

/** What `scene.start('Game', data)` may carry. Phase 8; `null` means "resume what the save says". */
export interface GameSceneData {
  levelId?: string | null;
}

/**
 * Re-exported so the e2e specs can derive the drawn player's size instead of hardcoding it.
 * The value itself lives in `src/game/constants.ts` — one source, so a doc, a scene and a test
 * cannot each hold their own copy (Codex P8).
 */
export { RENDER_SCALE };

export class GameScene extends Phaser.Scene {
  private world!: World;
  private input$!: InputSnapshot;
  private accumulatorMs = 0;
  /**
   * The player's position immediately BEFORE the most recent tick, or `null` before any tick has
   * run. Read by `renderPlayerSprite` (`gamePlayerDraw.ts`) and, deliberately, by criterion 4.23's
   * e2e sampler — see `src/render/interpolate.ts` and `tests/e2e/drawnVsSim.ts`. **4.23 asserts the
   * drawn position EXACTLY against this field**, so renaming it makes that spec fail loudly rather
   * than quietly stop checking. (This said "read only by `renderPlayer`" until 2026-08-17; that
   * method was inlined and the sampler had been added.)
   *
   * A plain copy rather than a reference: `world.player` is mutated in place by the sim, so holding
   * a reference would make `prev` and `cur` the same object and the blend a no-op.
   */
  private prevPlayer: Point | null = null;
  private playerSprite!: Phaser.GameObjects.Sprite;
  private enemies!: EnemyLayer;
  /** Phase 14 level pieces: lifts, grates, conveyors, vents, checkpoints. */
  private pieces!: PiecesLayer;
  private dashTrail!: DashTrail;
  private gears!: GearLayer;
  /** The parallel HUD scene. Optional at the type level: `launch` is async, so a frame can beat it. */
  private ui?: UIScene;
  banner?: HelpBannerLayer;
  /** Phase 7's sound manager. Optional for the same reason `ui` is: a frame can beat `create()`. */
  private audio?: AudioManager;
  private effects!: EffectAttachment;
  private parallax?: ParallaxAttachment;
  protected levelKey = '';
  /** The id `init(data)` was started with. `null` on a plain boot: resume whatever the save says. */
  private requestedLevelId: string | null = null;
  protected groundLayer!: Phaser.Tilemaps.TilemapLayer;
  /**
   * The drawn exit — Phase 8. `protected`, so the e2e spec reaches it through `window.__phaserGame`
   * the way `drawnVsSim.ts` and `perfSampler.ts` already read private scene state. That is the
   * established alternative to a ninth `window.__game` field, which is closed by a Phase 1 ruling.
   */
  protected goalObject!: Phaser.GameObjects.GameObject;
  /** Bound and sampled in `src/scenes/gameInput.ts`; see `bindKeys`/`sampleHeldKeys` below. */
  private held: HeldKeys = { left: [], right: [], jump: [], walk: [], attack: [], dash: [] };
  /**
   * DEV ONLY, every URL-flag overlay in one handle — `?tune=1`, `?probe=1`, `?pin=1`. One object
   * rather than three fields: a third would push this file past the 400-line cap, and splitting the
   * scene moves code `camera-follow-rate.test.ts` source-scans. Empty in production.
   */
  private dev: DevOverlays = {};

  /**
   * Whether the keyboard drives the PLAYER. ElementEditorScene turns it off, because there the
   * arrows nudge a collision strip instead.
   *
   * This is a flag rather than the subclass clearing the key arrays, and the difference is a bug
   * the code-reviewer gate owner measured. Held state is POLLED, so clearing `heldLeft`/`heldRight`
   * really does stop walking. The jump EDGE is not polled — it arrives through `key.on('down')`
   * listeners bound below (vault 2.5) — and those listeners stay attached to the `Key` objects no
   * matter what happens to the array holding them. `heldJump` contains UP, which the editor binds
   * to "nudge the strip up", so pressing it launched the character 57 px off the strip it was
   * editing. Nudging UP is exactly what you do when collision sits below the art, which is the
   * defect that scene exists for.
   *
   * One guard, in the one place both input paths pass through, rather than a detach per key.
   */
  protected playerInputEnabled = true;

  /** Has the flow already run for this level? Reset in `init()`. See `completionGate.ts`. */
  private completionHandled = false;
  /** Latch for the arrival flourish (inventory 2.6). Owned here; decided by `runGoalFlow`. */
  private goalPulseFired = false;

  constructor(key = 'Game') {
    super(key);
  }

  /**
   * Reset in `init()`, never the constructor (Phase 1's lesson). Scene starts are queued, so a
   * constructor runs once while `init` runs on every start AND restart — state initialised in the
   * constructor survives a restart and makes the second run differ from the first.
   */
  init(data?: GameSceneData): void {
    // Phase 8. `??` rather than `||`, so an explicit `''` is carried through to `resolveEntryLevel`
    // and REJECTED there instead of quietly meaning "resume" — that function is the one place the
    // hostile-input rules live, and this must not pre-filter for it.
    this.requestedLevelId = data?.levelId ?? null;
    this.accumulatorMs = 0;
    // Cleared with the accumulator: a stale `prev` from the previous level would blend the first
    // drawn frame between two different levels. `interpolatedPosition` also snaps on a leap, but
    // the honest reset is here rather than relying on that guard to catch a restart.
    this.prevPlayer = null;
    this.held = { left: [], right: [], jump: [], walk: [], attack: [], dash: [] };
    // 🔴 And the input flag, which finishing a level turns OFF. Phaser reuses the scene INSTANCE
    // across `scene.start`, so without this line level-02 opens with the character frozen and only a
    // page reload recovers — the whole game after level-01 is unplayable. Found by the Phase 8
    // code-reviewer gate owner; the e2e spec that advanced to level-02 asserted the id and the
    // overlay and never pressed a movement key, and neither did the hands-on pass.
    //
    // ⚠️ `ElementEditorScene` sets it back to `false` in `create()`, which runs AFTER `init()`, so
    // the dev tool is unaffected.
    this.playerInputEnabled = true;
    // Same trap, same defence, and BOTH latches need it: a scene instance that already ran one
    // completion flow would refuse the next, freezing level-02 the moment it is reached — and an
    // unreset pulse latch draws no arrival flourish from level-02 on (Codex impl review, blocker 1).
    this.completionHandled = false;
    this.goalPulseFired = false;
  }

  create(): void {
    const level = this.loadLevel();
    // Every world input is data off the parsed `.tmj` and nothing else — `gameLevelPick.ts` holds the
    // mapping and the reason it is stated in one place rather than inline here.
    this.world = createWorld(worldOptionsFor(level));
    applyFeelVariant(this.world);
    this.input$ = createSnapshot();

    // Layer specs live engine-free in `src/render/parallaxRig.ts`; `gameParallax.ts` applies them.
    this.parallax = createParallax(this, worldOfLevel(this.levelKey));
    // The tileset/layer resolution and the brass-cap surface rule live in `gameLevelDraw.ts`.
    this.groundLayer = drawLevelLayer(this, level, this.levelKey);
    // Phase 8: the exit, drawn from the SAME rect step 9d triggers on. Codex's plan review found the
    // phase had no renderer at all for it — an invisible trigger the player was meant to find (F4).
    this.goalObject = drawGoal(this, level.goal);
    const desc = playerRenderDesc(this.world.player, this.world.scale);
    registerAnimations(this);
    this.playerSprite = this.add
      .sprite(desc.x, desc.y, desc.animKey)
      .setOrigin(desc.originX, desc.originY)
      .setDepth(10);
    this.playerSprite.play(desc.animKey);

    this.enemies = new EnemyLayer(this, this.world);
    this.enemies.create();
    this.pieces = new PiecesLayer(this, this.world);
    this.pieces.create();
    this.dashTrail = new DashTrail(this, this.playerSprite).create();
    addIntroSign(this, level.intro, level.spawn, this.game.device.input.touch);

    // Phase 6: the HUD is a PARALLEL scene, not objects on this display list — see `UIScene` for
    // why that removes vault 6.1's reciprocal-ignore-list hazard instead of managing it.
    ({ ui: this.ui, gears: this.gears, banner: this.banner } = attachHud(this, this.world, () => this.helpText(), { input$: this.input$, isPlayerInputEnabled: () => this.playerInputEnabled, openLevelSelect: () => openLevelSelect(this), dash: this.world.abilities.dash }));

    // Phase 7. A plain module, not a scene, and torn down in `BootScene.init()` rather than from a
    // SHUTDOWN handler here — `src/game/audio.ts` carries the reasoning, which is Phase 6's HUD
    // lesson applied to a manager that is game-global rather than scene-owned.
    this.audio = createAudio(this, assetCatalog(this));

    this.bindKeys();

    // DEV ONLY, both off unless their query flag is present. The guard lives inside
    // `attachDevOverlays` so this call folds away entirely in production — see `gameDev.ts`.
    this.dev = attachDevOverlays(this, this.world);

    // Bounds/zoom/follow (criterion 3.4). Stays BEFORE `attachEffects` — see `gameCamera.ts`.
    applyCameraRig(this, level, this.playerSprite);
    this.effects = attachEffects(this, this.world, this.playerSprite);
    // Phase 11's welcome screen: parallel, and it PAUSES this scene. Once per page load.
    attachTitle(this, () => this.audio, () => openLevelSelect(this));

    // The positive terminal condition, set here rather than in Boot: Boot now routes onward, so
    // "the gate passed" and "the game is running" are different facts. If this scene fails to
    // create, `ready` stays false with `bootError` null — the third state, a hang, which the QA
    // gate can see precisely because it is distinct from both of the others (vault 1.4).
    //
    // `levelId` fills the slot Phase 1 cut on the eight-field debug surface and left null. No new
    // field, so the surface is still closed at eight (a ninth needs a STOP-and-ask). The count read
    // "nine" here and in three documents until 2026-08-14; `src/debug/globals.ts` is the authority.
    updateDebugState({
      sceneKey: this.scene.key,
      ready: true,
      bootError: null,
      levelId: level.id,
    });
    publishWorldState(this.world);
  }

  /**
   * The controls banner's text. The string itself lives in `gameDev.ts`; this stays a `protected`
   * method because `ElementEditorScene` overrides it to describe its own controls.
   */
  protected helpText(): string {
    return helpLine(this.audio?.settings(), this.game.device.input.touch);
  }

  /**
   * Advance simulated time to catch up with real time.
   *
   * `delta` is the ONLY millisecond value in the whole movement path, and it never crosses into
   * `src/sim/`. Whole ticks are drained; the remainder stays in the accumulator, so a 144 Hz
   * monitor and a 30 Hz one run the identical simulation at different sampling rates rather than
   * two different games (vault 2.1).
   */
  update(_time: number, delta: number): void {
    // The arithmetic lives in `src/game/frameClock.ts`, not here. Adversarial review brief 2 found
    // the backlog-drop branch had no test and could not have one inside a scene method — vault
    // 2.12: if a scene rule has an edge case, that's the move, not a browser test.
    const drain = drainTicks(this.accumulatorMs, delta);
    this.accumulatorMs = drain.remainderMs;
    const ticks = drain.ticks;

    // 🔴 Phaser applies the follow lerp ONCE PER RENDERED FRAME, so a constant is a frame-rate
    // dependency — and the shipped one was tuned at 240 Hz. `followLerpForFrame`'s header carries
    // the measurements and is the ONE place they live. Written here every frame because
    // `Camera.preRender` reads `lerp` during the render step after this method; `startFollow`'s
    // argument only ever applies to the first frame.
    const followLerp = followLerpForFrame(delta);
    this.cameras.main.lerp.set(followLerp, followLerp);

    // Binding and per-frame sampling both live in `src/scenes/gameInput.ts` — see its header. This
    // scene still owns `playerInputEnabled` and the DEV scene-switch/fixture-spawn callbacks.
    sampleHeldKeys(this.input$, this.held, this.playerInputEnabled, this.ui?.touchHeld());
    // Called even when `ticks === 0`, and that case is load-bearing: it must NOT consume the
    // input snapshot. A frame too short to produce a whole tick that ate a jump press is vault
    // 2.4's "a tick ran is not your input was consumed", inverted.
    //
    // 🔴 The batch is SPLIT, and both why-it-is-split and the defect that lived here before it moved
    // are in `src/sim/advanceSplit.ts`'s header. Stated in ONE place on purpose: it was explained
    // here, in a scene method no test could reach, and the explanation outlived its own accuracy for
    // a whole phase (vault C9 — a wrong comment is worse than none).
    const events = advanceSplit(this.world, this.input$, ticks, () => {
      this.prevPlayer = { x: this.world.player.x, y: this.world.player.y };
      // The enemies' half of the same snapshot, taken at the same instant and for the same reason.
      // It was missing until 2026-08-14, which left every enemy drawn at raw tick positions while
      // the player was blended — three still frames then a jump, at 240 Hz. The user reported it as
      // the scavenger "not smooth like my character", and the comparison in those words is literally
      // what the code was doing.
      this.enemies.snapshot();
    });
    // A respawn moves the player the width of the level in one tick. `interpolatedPosition`
    // already snaps past `MAX_LEAP_PX`, but only past it — a player who dies within 48px of the
    // spawn would be blended across the gap instead. Dropping the snapshot says "there is no
    // previous position to come from", which is the truth about a respawn and needs no threshold.
    if (events.respawned) {
      this.prevPlayer = null;
    }

    // Arrival flourish + completion flow, both edge-driven and latched — `gameComplete.ts` (2.6).
    const onCompleted = (): void => {
      this.playerInputEnabled = false;
    };
    ({ pulseFired: this.goalPulseFired, handled: this.completionHandled } = runGoalFlow({
      scene: this, ui: this.ui, goalObject: this.goalObject, world: this.world,
      levelId: this.levelKey, catalog: assetCatalog(this), events, onCompleted,
      pulseFired: this.goalPulseFired, handled: this.completionHandled,
    }));

    // Cues come from the batch's OR-accumulated edges, which is what makes them survive a frame
    // that drained five ticks — the whole reason `TickEvents` exists rather than a state diff
    // *(vault 2.5)*. `audioCues` is pure and lives in `src/sim/`, so what plays here and what the
    // unit suite asserts are one definition, not two that agree on the happy path.
    this.audio?.playCues(audioCues(events));

    // The draw fan-out, and its ORDER, live in `gameFrameDraw.ts` — the seventh extraction out of
    // this file, and the first one to take logic rather than trim lines. Order is load-bearing:
    // see that file's header before rearranging anything.
    drawFrame({
      world: this.world, camera: this.cameras.main, playerSprite: this.playerSprite,
      prevPlayer: this.prevPlayer, accumulatorMs: this.accumulatorMs,
      feelTuner: import.meta.env.DEV
        ? (devSeam('__DEVSEAM_GameScene_feelTunerPass__'), this.dev.feelTuner)
        : undefined,
      effects: this.effects, ui: this.ui, gears: this.gears, enemies: this.enemies, pieces: this.pieces, dashTrail: this.dashTrail,
      parallax: this.parallax?.images ?? [], motionProbe: this.dev.motionProbe, deltaMs: delta,
      pinProbe: this.dev.pinProbe, ticks, dropped: drain.dropped, publish: publishWorldState,
    });
  }

  private bindKeys(): void {
    const dev = import.meta.env.DEV
      ? (devSeam('__DEVSEAM_GameScene_bindKeysDevActions__'),
        {
          togglePlayground: () => this.togglePlayground(),
          toggleElementEditor: () => this.toggleElementEditor(),
          toggleGym: () => this.toggleGym(),
          spawnDevFleet: () => this.spawnDevFleet(),
          spawnDevLowHpEnemy: () => this.spawnDevLowHpEnemy(),
        })
      : undefined;
    this.held = bindPlayerKeys(
      this,
      this.input$,
      () => this.playerInputEnabled,
      dev,
      // Phase 8's ESC. The scene-key guard that keeps the two GameScene subclasses out of the menu
      // lives with the action, in `gameLevelPick.openLevelSelect`.
      () => openLevelSelect(this),
      // A getter, not the manager: `bindKeys` runs during `create()` and a captured reference
      // would go stale the moment Boot tore the manager down and `create()` built a new one.
      //
      // 🔴 Passed UNCONDITIONALLY. It read `this.audio ? () => this.audio! : undefined`, which
      // decided whether the mute and volume keys exist at all from the field's value at bind time —
      // correct today only because `createAudio` happens to run two lines above `bindKeys`. Any
      // reorder, or a subclass that binds before creating audio, would ship a build with no mute key
      // and no error. `gameInput.ts` does the nullish check per press instead, where it is cheap and
      // where a null manager is a no-op rather than a missing feature.
      () => this.audio,
    );
  }

  /**
   * The two DEV fixtures and the three DEV scene toggles.
   *
   * Every body is one delegating line, and every guard lives in `gameDev.ts` INSIDE the function it
   * guards — not out here on the call. That is what keeps the scene-key literals out of `dist/`,
   * and `tools/gen/verify-dist.mjs` is what proves it. These stay `protected` methods rather than
   * direct calls because `ElementEditorScene` overrides `toggleElementEditor`.
   */
  protected spawnDevFleet(): void {
    spawnFleetFixture(this.world);
  }

  protected spawnDevLowHpEnemy(): void {
    spawnLowHpFixture(this.world);
  }

  /**
   * The two GameScene subclasses are handed the FIRST catalogued level explicitly, not the saved one —
   * see `startDevScene`. `Gym` has no level and ignores it.
   */
  protected togglePlayground(): void {
    startDevScene(this, 'Playground', firstLevelId(this));
  }

  protected toggleElementEditor(): void {
    startDevScene(this, 'ElementEditor', firstLevelId(this));
  }

  protected toggleGym(): void {
    startDevScene(this, 'Gym');
  }

  /**
   * Which level to play. The deciding — the save, the unlock rule, the hostile-`lastLevel` cases —
   * lives in `gameLevelPick.ts`; this keeps only the assignment to `levelKey`, which
   * `ElementEditorScene` reads when it writes a `.tmj` back out.
   */
  protected loadLevel(): LevelData {
    const picked = pickLevel(this, this.requestedLevelId);
    this.levelKey = picked.key;
    return picked.level;
  }

  protected get simWorld(): World {
    return this.world;
  }
}
