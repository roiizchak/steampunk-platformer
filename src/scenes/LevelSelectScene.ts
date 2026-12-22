/**
 * The level menu — Phase 8. Ships, so it is registered in **both** arms of `config.ts`.
 *
 * ## Why the game does not boot into this
 *
 * The owner's decision this phase: **Boot routes to `Game`**, and this screen is reached by a key.
 * Every Phase 1–7 e2e spec asserts `sceneKey === 'Game'` after `ready`, and a menu in front of the
 * game would have turned ~40 passing specs red for a reason that has nothing to do with what they
 * test. Boot-to-Game also means a returning player lands in their level rather than in a list.
 *
 * ## Lock state comes from the save and the catalog, never from a level's name
 *
 * `isUnlocked` decides, against the catalog's order *(vault 3.3)*. This scene has no opinion; it draws
 * what it is told. That is why a corrupt save entry shows here as a **locked** level — `readProgress`
 * drops the entry, so `completedIds` never sees it, so the next level is not unlocked. The failure
 * direction is chosen in `save.ts` and simply arrives here.
 *
 * ## The gear totals are parsed, not stored
 *
 * `best 6 / 9` needs the level's gear count, and the only honest source is the level file. Boot has
 * already loaded and validated every catalogued `.tmj` into the tilemap cache — that is what
 * `bootLevels.ts` does — so parsing them here is a cache read, not I/O, and the number cannot drift
 * from the level that shipped the way a hand-maintained total would.
 */

import Phaser from 'phaser';
import { bestGears, completedIds, readProgress, safeLocalStorage, starMarks, starsFor } from '../game/save';
import { parseLevel } from '../game/tilemap';
import { isUnlocked } from '../sim/progress';
import { updateDebugState } from '../debug/globals';
import { LEVEL_SELECT_KEY, assetCatalog, levelOrder } from './gameLevelPick';
import { touchMenuLayout, type HitBox } from '../render/touchLayout';
import {
  drawLevelButton,
  paintLevelButton,
  resizeLevelButton,
  type LevelButton,
} from './levelButtons';
import { attachRotatePrompt } from './rotateGuard';
import { attachTapRoutes } from './touchRoutes';
import { keepTapRoutesSized } from './tapRouteResize';
import { MENU_PAGE_SIZE, pageArrowBoxes, pageCount, pageOf, pageTitle, turnPage } from './menuPages';

const TITLE_STYLE = { fontFamily: 'monospace', fontSize: '56px', color: '#f0d79a' } as const;
const HINT_STYLE = { fontFamily: 'monospace', fontSize: '22px', color: '#8f8776' } as const;
/**
 * 🔴 The touch hint gets its own size, and it is not a preference.
 *
 * At 22 game px the line reads at **7.6 CSS px** on the smallest in-scope landscape phone — the
 * smallest text in the game, and the only string that tells a touch player the rows are tappable.
 * `helpBanner.ts:32` already records `#8f8776` shipping bare as a defect and repairs it there at
 * 43 px bold; the diagnosis was made in one file and not carried across. 40 px is 13.9 CSS px.
 */
const TOUCH_HINT_STYLE = { ...HINT_STYLE, fontSize: '40px' } as const;
const ROW_STYLE = { fontFamily: 'monospace', fontSize: '34px' } as const;

/**
 * 🔴 The three row inks live in `levelButtons.ts` now, with the measurements that chose them.
 *
 * `LOCKED_COLOUR` was `#5d5748`, which is **2.64:1** against the config's `#12100e` ground at
 * 11.8 CSS px — not text, texture. On first launch four of the five rows are locked, so a
 * stranger's first view of this menu was one readable row and four unreadable ones, with the word
 * `locked` — the only thing explaining why a tap does nothing — rendered in the ink they cannot
 * read. `#8f8776` is already in the palette and measures 5.33:1. Found by the UI/UX gate, and the
 * reason `levelButtons.ts` draws an UNFILLED plate: a brass fill puts that 5.33:1 back to 3.52:1.
 */

/** One row: the model, plus the drawn button. `text` keeps its name — see `LevelButton`. */
interface Row extends LevelButton {
  id: string;
  unlocked: boolean;
  label: string;
}

export class LevelSelectScene extends Phaser.Scene {
  private rows: Row[] = [];
  private cursor = 0;
  /** Held so a resize can re-centre them against the LIVE width, never a literal (vault 6.2). */
  private title?: Phaser.GameObjects.Text;
  private hint?: Phaser.GameObjects.Text;
  /** Phase 14: the '<' and '>' page-turn marks, drawn in the margins. */
  private arrowMarks: Phaser.GameObjects.Text[] = [];
  constructor() {
    super(LEVEL_SELECT_KEY);
  }

  /**
   * Reset here, not in the constructor — Phase 1's lesson. A scene start is queued and the constructor
   * runs once, so state initialised there survives a restart and makes the second visit differ from
   * the first: a cursor left on row 4 would open a locked level after the save was cleared.
   */
  init(): void {
    this.rows = [];
    this.cursor = 0;
    this.title = undefined;
    this.hint = undefined;
    this.arrowMarks = [];
    // 🔴 `started` belongs here for exactly the reason the paragraph above gives, and the Codex
    // round-3 review caught that the latch was declared as a FIELD INITIALISER instead. Phaser
    // preserves the scene instance across a shutdown (`Systems.js:760-788`), so a field initialiser
    // runs once for the life of the game: after one level was chosen, coming back through ESC found
    // `started === true` and every tap AND every ENTER returned early. The menu was dead until
    // reload — a repair for a two-finger race that broke the one-finger case.
    this.started = false;
  }

  create(): void {
    const catalog = assetCatalog(this);
    const order = levelOrder(catalog);
    const save = readProgress(safeLocalStorage());
    const done = completedIds(save);

    // 🔴 **ONE layout path since 2026-09-01, not two.** The desktop rows were 68 game px of bare
    // text — 23.6 CSS px at the worst in-scope scale, under half the floor this project sets for
    // every other target — and `touchMenuLayout(5, 1920, 1080)` yields rows of 1190 x 160, bigger
    // than that at every viewport and never smaller. So the band is unconditional and the desktop
    // `ROW_HEIGHT` arithmetic is gone. The owner asked for buttons on BOTH, so there is no longer a
    // reason to keep a second geometry alive to drift.
    //
    // `touch` still decides two things, and only two: whether tap routes attach at all (criterion
    // 12.7 — desktop gains no hit targets) and what the hint STRING says, since a phone has no
    // ENTER key.
    const touch = this.game.device.input.touch;
    // ⚠️ The LIVE size, and ONE array mutated in place from here on. With a filled view
    // the view can widen while this screen is up, and `attachTapRoutes` and `attachRotatePrompt`
    // both capture this reference — `RotatePrompt.refresh()` re-reads it every call — so one
    // in-place rewrite keeps the zones and the rotate guard on the same geometry.
    // `tapRouteResize.ts` explains why replacing the array instead would split them.
    const view = this.scale.gameSize;
    // Phase 14: one band of at most five rows, reused by every page (`menuPages.ts` says why).
    const perPage = Math.min(MENU_PAGE_SIZE, order.length);
    const band = touchMenuLayout(perPage, view.width, view.height);
    const arrows = pageCount(order.length) > 1 ? pageArrowBoxes(band, view.width) : [];

    // The band has drawn edges at 91 and 1019, so the heading and the hint move OUT of it rather
    // than over it. The old desktop heading at y = 160 would land inside row 0.
    this.title = this.add.text(view.width / 2, 48, 'SELECT LEVEL', TITLE_STYLE).setOrigin(0.5);

    this.rows = order.map((id, index) => {
      const unlocked = isUnlocked(id, done, order);
      const label = this.rowLabel(id, unlocked, save, index);
      const box = band[index % MENU_PAGE_SIZE]!;
      return { id, unlocked, label, ...drawLevelButton(this, box, label, unlocked, ROW_STYLE) };
    });

    // Open on the furthest playable level rather than on row 0. A player with four levels done wants
    // the fifth, and the arrow keys are there for anyone who wants an earlier one.
    const lastPlayable = this.rows.map((row) => row.unlocked).lastIndexOf(true);
    this.cursor = lastPlayable < 0 ? 0 : lastPlayable;

    this.hint = this.add
      .text(
        view.width / 2,
        view.height - 34,
        // A phone has no UP, no DOWN and no ENTER; naming them here was advertising keys the
        // reader does not have, on the one screen built for the reader who does not have them.
        // Only the STRING and the STYLE stay conditional — the position no longer is.
        arrows.length > 0
          ? touch
            ? 'TAP a level   ·   TAP a side for the next world'
            : 'UP / DOWN choose   ·   LEFT / RIGHT world   ·   ENTER play'
          : touch
            ? 'TAP a level to play'
            : 'UP / DOWN choose   ·   ENTER play',
        touch ? TOUCH_HINT_STYLE : HINT_STYLE,
      )
      .setOrigin(0.5);

    this.bindKeys();
    // Tapping a row moves the cursor onto it and plays it — the same two steps ENTER takes, so a
    // LOCKED row repaints and refuses exactly as it does for the keyboard. Letting a tap bypass
    // `play()`'s refusal would hand the player level-01 while the menu showed level-04 selected:
    // `resolveEntryLevel` silently substitutes `order[0]` for a locked id.
    // The arrow boxes ride in the same target list, so one resize rewrite moves both (in place).
    this.arrowMarks = arrows.map((box) =>
      this.add.text(box.x + box.w / 2, box.y + box.h / 2, box.id === 'page-prev' ? '<' : '>', TITLE_STYLE).setOrigin(0.5),
    );
    const routes = attachTapRoutes(this, touch, [...band, ...arrows], (id) => {
      if (id === 'page-prev' || id === 'page-next') {
        this.cursor = turnPage(this.cursor, id === 'page-prev' ? -1 : 1, this.rows.length);
        this.paint();
        return;
      }
      // A row box names its slot on the CURRENT page, not a level.
      const index = pageOf(this.cursor) * MENU_PAGE_SIZE + Number(id.slice('row-'.length));
      if (!Number.isInteger(index) || index < 0 || index >= this.rows.length) return;
      this.cursor = index;
      this.paint();
      this.play();
    });
    // Phone portrait, where no row height clears the 44 CSS px floor. `UIScene` — which carries the
    // prompt during play — has retired itself by the time this menu is up, because `Game` is gone,
    // so this screen says it itself. The same call also makes the row taps above dead while the
    // prompt is up (`touchRoutes.ts`).
    // The SAME targets the routes were given: a prompt asked about fewer would stay down while the
    // route it covers is dead (`rotatePromptWanted`'s own warning).
    attachRotatePrompt(this, touch, [...band, ...arrows]);
    keepTapRoutesSized(this, routes, (size) => {
      const next = touchMenuLayout(perPage, size.width, size.height);
      for (const [i, box] of next.entries()) if (band[i]) Object.assign(band[i], box);
      const nextArrows = arrows.length > 0 ? pageArrowBoxes(band, size.width) : [];
      for (const [i, box] of nextArrows.entries()) if (arrows[i]) Object.assign(arrows[i], box);
      this.placeRows(band);
    });
    this.paint();

    /**
     * 🔴 Publish, or the debug surface reports a running game while a menu is on screen.
     *
     * `state` in `src/debug/globals.ts` is module-level and only ever patched, so without this the
     * eight fields keep whatever `GameScene` last wrote: `sceneKey: 'Game'`, `ready: true`, a
     * `levelId` for a level that is not loaded, and a frozen player at frozen coordinates. Every one
     * of them is a lie for as long as the menu is up — and `gameHarness.bootToGame` asserts
     * `sceneKey === 'Game'`, so that assertion, which about forty specs stand on, would be satisfied
     * by this screen. This is the first SHIPPED scene the player can reach that does not extend
     * `GameScene`, so it is the first one that had to say so itself. Found by the Phase 8
     * code-reviewer's adversarial brief; the Phase 8 spec had quietly worked around it with
     * `scene.isActive('LevelSelect')` instead.
     *
     * `player` and `levelId` go to `null` because there is no level here — the honest value, and the
     * same one `BootScene` publishes before it routes. `ready` stays true: it is the boot's terminal
     * condition, and the boot really did finish.
     */
    updateDebugState({ sceneKey: this.scene.key, player: null, levelId: null });
  }

  /**
   * `level-03  ·  best 6 / 9`, or `level-04  ·  locked`.
   *
   * The gear total is parsed off the shipped `.tmj` in the cache — see this file's header. A level that
   * somehow failed to parse shows as unlocked-with-no-score rather than crashing the menu: Boot has
   * already refused to route on an unparseable level, so reaching this catch means something stranger
   * has happened than a bad level, and a menu that throws leaves no way out of it.
   */
  private rowLabel(id: string, unlocked: boolean, save: ReturnType<typeof readProgress>, index: number): string {
    if (!unlocked) {
      return `${index + 1}. ${id}   ·   locked`;
    }
    let total = 0;
    try {
      const cached = this.cache.tilemap.get(id) as { data?: unknown } | undefined;
      total = parseLevel(id, cached?.data).gears.length;
    } catch {
      return `${index + 1}. ${id}`;
    }
    // Phase 14: the star rank leads — finish, every gear, no death.
    return `${index + 1}. ${id}   ·   ${starMarks(starsFor(save, id, total))}   ·   best ${bestGears(save, id, total)} / ${total}`;
  }

  private bindKeys(): void {
    const keyboard = this.input.keyboard;
    if (!keyboard) return;
    const { UP, DOWN, W, S, ENTER } = Phaser.Input.Keyboard.KeyCodes;
    // `emitOnRepeat: false`, matching `gameInput.ts`: the OS repeats a held key ~30 times a second and
    // a repeating cursor would shoot past every row.
    const addKey = (code: number) => keyboard.addKey(code, true, false);
    addKey(UP).on('down', () => this.move(-1));
    addKey(W).on('down', () => this.move(-1));
    addKey(DOWN).on('down', () => this.move(1));
    addKey(S).on('down', () => this.move(1));
    const { LEFT, RIGHT, A, D } = Phaser.Input.Keyboard.KeyCodes;
    const turn = (dir: -1 | 1) => {
      this.cursor = turnPage(this.cursor, dir, this.rows.length);
      this.paint();
    };
    addKey(LEFT).on('down', () => turn(-1));
    addKey(A).on('down', () => turn(-1));
    addKey(RIGHT).on('down', () => turn(1));
    addKey(D).on('down', () => turn(1));
    // 🔴 `event.repeat` is the guard, and it is load-bearing. The last level's completion panel is
    // dismissed with ENTER and `scene.start` is QUEUED, so this scene's `create()` runs while that
    // ENTER is still physically held. The `Key` built one line above is brand new with
    // `isDown === false`, so the OS auto-repeat ~500 ms later looks to Phaser like a fresh press —
    // `emitOnRepeat: false` cannot help, because Phaser has no memory of a press it never saw. The
    // menu would open on the just-finished level and immediately replay it. The NATIVE event knows:
    // every keydown after the first for a held key carries `repeat: true`.
    addKey(ENTER).on('down', (_key: Phaser.Input.Keyboard.Key, event: KeyboardEvent) => {
      if (event.repeat) return;
      this.play();
    });
    keyboard.addCapture('UP,DOWN,W,S,ENTER,LEFT,RIGHT,A,D');
  }

  private move(delta: number): void {
    if (this.rows.length === 0) return;
    this.cursor = (this.cursor + delta + this.rows.length) % this.rows.length;
    this.paint();
  }

  /** Move everything drawn onto the band's current geometry. Called on every resize. */
  private placeRows(band: readonly HitBox[]): void {
    const { width, height } = this.scale.gameSize;
    this.title?.setPosition(width / 2, 48);
    this.hint?.setPosition(width / 2, height - 34);
    this.rows.forEach((row, index) => {
      const box = band[index % MENU_PAGE_SIZE];
      if (box) resizeLevelButton(row, box);
    });
    const arrows = pageArrowBoxes(band, width);
    this.arrowMarks.forEach((mark, i) => {
      const box = arrows[i];
      if (box) mark.setPosition(box.x + box.w / 2, box.y + box.h / 2);
    });
  }

  private paint(): void {
    // Phase 14: only the cursor's page is shown, and the heading names its world.
    const page = pageOf(this.cursor);
    this.rows.forEach((row, index) => {
      const shown = pageOf(index) === page;
      for (const piece of [row.plate, row.text, ...row.lock]) piece.setVisible(shown);
      paintLevelButton(row, index === this.cursor, row.unlocked);
    });
    const pages = pageCount(this.rows.length);
    this.title?.setText(pages > 1 ? pageTitle(page) : 'SELECT LEVEL');
    this.arrowMarks[0]?.setVisible(page > 0);
    this.arrowMarks[1]?.setVisible(page < pages - 1);
  }

  /**
   * Start the selected level — or refuse.
   *
   * 🔴 The refusal is not cosmetic. `resolveEntryLevel` would reject a locked id anyway and silently
   * drop the player into level-01, which reads as the menu ignoring the keypress. Refusing here keeps
   * the two rules agreeing *and* keeps the reason visible: the row is drawn `locked`, and pressing
   * ENTER on it does nothing.
   */
  /** One start per visit — reset in `init()`, never only here. See `play()`. */
  private started = false;

  private play(): void {
    // 🔴 Latched, and the Codex implementation review is why. `attachTapRoutes` spends a press per
    // POINTER — correctly, so a lifted finger can tap a second row after a locked one refused — so
    // two fingers landing on two unlocked rows in the same frame called `play()` twice and queued
    // two `scene.start('Game')` ops. `ScenePlugin.start` is a queued op (`ScenePlugin.js:481-484`),
    // so both would drain and which level wins is whichever finger landed second. ENTER cannot do
    // this; a phone can.
    if (this.started) return;
    const row = this.rows[this.cursor];
    if (!row || !row.unlocked) return;
    this.started = true;
    this.scene.start('Game', { levelId: row.id });
  }
}
