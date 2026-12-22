/**
 * Phase 14 — draws the level pieces (`src/render/piecesView.ts` decides, this applies).
 *
 * One Rectangle per description, created once and updated every frame. The count never changes
 * after `create()`: a crumbled plank goes to alpha 0 rather than being destroyed, for the same
 * reason collected gears stay in `world.gears` (an index must keep naming the same body).
 */

import type Phaser from 'phaser';
import { FOREMAN_ART, pieceDraws, type PieceArt, type PieceDraw } from '../render/piecesView';
import type { World } from '../sim/types';
import { playIfChanged } from './playAnim';

/**
 * The narrowest scene surface this layer uses, so a fake scene can drive it in a unit test. `image`,
 * `tileSprite` and `textures` are optional: without them (or without a piece's texture) the
 * grey-box rect is what draws, which is also what happens when an art file fails to load.
 */
export interface PiecesScene {
  add: {
    rectangle(x: number, y: number, w: number, h: number, color: number): Phaser.GameObjects.Rectangle;
    image?(x: number, y: number, key: string): Phaser.GameObjects.Image;
    tileSprite?(x: number, y: number, w: number, h: number, key: string): Phaser.GameObjects.TileSprite;
    sprite?(x: number, y: number, key: string): Phaser.GameObjects.Sprite;
  };
  textures?: { exists(key: string): boolean };
  /** Registered from the catalog's sheets (`gameAnimations.ts`); a missing clip leaves the still. */
  anims?: { exists(key: string): boolean };
}

type ArtObject = Phaser.GameObjects.Image | Phaser.GameObjects.TileSprite | Phaser.GameObjects.Sprite;

/** Where an art object goes for this frame's draw. Its texture's own size sets its height. */
function placeArt(obj: ArtObject, d: PieceDraw, a: PieceArt, hasAnim: (key: string) => boolean): void {
  const sprite = 'play' in obj ? obj : null;
  if (sprite && a.anim !== undefined && hasAnim(a.anim)) {
    // `playIfChanged` keys on `getName()`, which still names a clip after `stop()` — so a mode that
    // went to a still and back (walk -> windup -> walk) must be restarted, not skipped.
    if (sprite.anims.isPlaying) playIfChanged(sprite, a.anim);
    else sprite.play(a.anim);
  } else {
    if (sprite?.anims.isPlaying) sprite.stop();
    if (obj.texture.key !== a.key) obj.setTexture(a.key);
  }
  const frame = obj.frame;
  obj.setFlipX(a.flipX).setAlpha(d.alpha);
  if (a.fit === 'tile') {
    const t = obj as Phaser.GameObjects.TileSprite;
    t.setPosition(d.x, d.y).setSize(d.w, frame.height);
    t.tilePositionX = a.scrollX;
  } else if (a.fit === 'stretch') {
    obj.setPosition(d.x, d.y).setDisplaySize(d.w, frame.height);
  } else if (a.fit === 'stand') {
    obj.setPosition(d.x + d.w / 2, d.y + d.h + (a.sinkY ?? 0));
  } else {
    obj.setPosition(d.x + d.w / 2, d.y + d.h / 2);
  }
}

export class PiecesLayer {
  readonly bodies: Phaser.GameObjects.Rectangle[] = [];
  /** The art drawn instead of `bodies[i]`, or null where the rect itself draws. Same indices. */
  readonly art: (ArtObject | null)[] = [];

  constructor(
    private readonly scene: PiecesScene,
    private readonly world: World,
  ) {}

  create(): void {
    for (const d of pieceDraws(this.world)) {
      // Depth 7: under the gears (8), the enemies (9) and the player (10), over the tiles.
      this.bodies.push(this.scene.add.rectangle(d.x, d.y, d.w, d.h, d.color).setOrigin(0, 0).setDepth(7));
      this.art.push(this.makeArt(d));
    }
    this.update();
  }

  update(alpha = 1): void {
    const draws = pieceDraws(this.world, alpha);
    for (const [i, d] of draws.entries()) {
      const body = this.bodies[i];
      if (body === undefined) continue;
      body.setPosition(d.x, d.y).setSize(d.w, d.h).setFillStyle(d.color, 1).setAlpha(d.alpha);
      const obj = this.art[i];
      if (obj && d.art) {
        body.setVisible(false);
        placeArt(obj, d, d.art, (k) => this.scene.anims?.exists(k) ?? false);
      }
    }
  }

  /**
   * A texture swap (the lamp lighting, the Foreman changing mode) only ever moves between keys of one
   * piece, so the art is decided once from the first draw. Every state's file is checked here, so a
   * piece whose second state failed to load stays a rect rather than going missing mid-level.
   */
  private makeArt(d: PieceDraw): ArtObject | null {
    const a = d.art;
    const { add, textures } = this.scene;
    if (!a || !textures || !add.image || !add.tileSprite) return null;
    const keys = a.key.startsWith('foreman-') ? Object.values(FOREMAN_ART) : a.key.startsWith('checkpoint-') ? CHECKPOINT_KEYS : [a.key];
    if (!keys.every((k) => textures.exists(k))) return null;
    // A Sprite only where a clip can play (the Foreman and the drone); an Image everywhere else.
    const obj =
      a.fit === 'tile'
        ? add.tileSprite(d.x, d.y, d.w, 1, a.key).setOrigin(0, 0)
        : a.key.startsWith('foreman-') || a.anim !== undefined
          ? add.sprite
            ? add.sprite(d.x, d.y, a.key)
            : add.image(d.x, d.y, a.key)
          : add.image(d.x, d.y, a.key);
    if (a.fit === 'stand') obj.setOrigin(0.5, 1);
    else if (a.fit === 'stretch') obj.setOrigin(0, 0);
    else if (a.fit === 'centre') obj.setOrigin(0.5, 0.5);
    return obj.setDepth(7);
  }
}

const CHECKPOINT_KEYS = ['checkpoint-off', 'checkpoint-on'];

/** The sign's text for this device: on touch, every `(key names)` aside is removed. */
export function introFor(intro: string, touch: boolean): string {
  return touch ? intro.replace(/\s*\([^)]*\)/g, '') : intro;
}

/**
 * Phase 14: a sign at the spawn naming the level's new move or piece. World-space text, so it stays
 * where it was put and scrolls away as the player leaves — a signpost, not a HUD element.
 */
export function addIntroSign(
  scene: { add: { text(x: number, y: number, text: string, style: object): Phaser.GameObjects.Text } },
  intro: string | null,
  spawn: { x: number; y: number },
  touch = false,
): Phaser.GameObjects.Text | null {
  if (intro === null) return null;
  return scene.add
    // On the brick BELOW the walkway: the sky band above the player holds the help banner, which
    // re-wraps with the view width, and the walkway itself holds gears and spikes.
    // Key names are written in parentheses, and a touch device has none of those keys: the sign drops
    // them there, as `helpLine` drops the whole keyboard banner.
    .text(spawn.x + 600, spawn.y + 170, introFor(intro, touch), {
      fontFamily: 'monospace',
      fontSize: '36px',
      color: '#f0d79a',
      stroke: '#12100e',
      strokeThickness: 8,
      align: 'center',
      wordWrap: { width: 820 },
    })
    .setOrigin(0.5)
    .setDepth(6);
}
