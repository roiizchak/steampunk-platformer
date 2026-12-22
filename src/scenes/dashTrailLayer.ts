/**
 * Phase 14 — draws the dash's after-images (`src/render/dashTrail.ts` decides, this applies). Three
 * Images made once and re-pointed every frame at the player's CURRENT frame, so a ghost is always the
 * pose being drawn, offset back along the dash.
 */
import type Phaser from 'phaser';
import { DASH_GHOSTS, dashGhosts, recordTicks } from '../render/dashTrail';
import type { Point } from '../render/interpolate';
import type { World } from '../sim/types';

/** The corner of the scene this uses, so a fake can drive it in a unit test. */
export interface TrailScene {
  add: { image(x: number, y: number, key: string): Phaser.GameObjects.Image };
}

export class DashTrail {
  readonly ghosts: Phaser.GameObjects.Image[] = [];
  private readonly history: Point[] = [];
  private lastTick = -1;

  constructor(
    private readonly scene: TrailScene,
    private readonly player: Phaser.GameObjects.Sprite,
  ) {}

  create(): this {
    for (let i = 0; i < DASH_GHOSTS.length; i += 1) {
      // Depth 9.5: under the player (10), over the enemies (9).
      const ghost = this.scene.add.image(0, 0, this.player.texture.key);
      this.ghosts.push(ghost.setOrigin(this.player.originX, this.player.originY).setDepth(9.5).setVisible(false));
    }
    return this;
  }

  update(world: World): void {
    recordTicks(this.history, this.lastTick, world.tickCount, { x: world.player.x, y: world.player.y });
    this.lastTick = world.tickCount;
    const shown = dashGhosts(world.moves.dashTicks, this.history);
    this.ghosts.forEach((ghost, i) => {
      const s = shown[i];
      if (s === undefined) {
        ghost.setVisible(false);
        return;
      }
      ghost
        .setTexture(this.player.texture.key, this.player.frame.name)
        .setFlipX(this.player.flipX)
        .setPosition(s.x, s.y)
        .setAlpha(s.alpha)
        .setVisible(true);
    });
  }
}
