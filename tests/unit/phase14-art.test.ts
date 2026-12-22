import { describe, expect, it } from 'vitest';

import { PiecesLayer, type PiecesScene } from '../../src/scenes/piecesLayer';
import { CHECKPOINT_SINK_PX, FOREMAN_SINK_PX, DRONE_ANIM, FOREMAN_ANIM, FOREMAN_ART, pieceDraws } from '../../src/render/piecesView';
import { parallaxLayers } from '../../src/render/parallaxRig';
import { worldOfLevel } from '../../src/scenes/menuPages';
import { createWorld } from '../../src/sim/tick';
import { readPng } from '../../tools/gen/png.mjs';
import catalog from '../../public/assets/index.json';
import { AUDIO_CUES } from '../../src/sim/audioCues';

/**
 * Phase 14C — the generated art reaches the screen (CLAUDE.md §2: every render module owes a
 * draw-path gate). Behavioural, against a fake scene that records what it was asked to draw, in the
 * shape of `pieces-draw-path.test.ts`; plus the shipped bytes, as `shipped-backgrounds.test.ts` does.
 */

interface FakeObj {
  kind: string; key: string; x: number; y: number; w: number; h: number; alpha: number; visible: boolean;
  flipX: boolean; tilePositionX: number; originX: number; originY: number;
  texture: { key: string }; frame: { width: number; height: number };
  anim?: { name: string; isPlaying: boolean }; plays: number;
}

function fakeScene(loaded: (key: string) => boolean, sheets: Set<string> = new Set()) {
  const made: FakeObj[] = [];
  const obj = (kind: string, x: number, y: number, w: number, h: number, key = ''): FakeObj => {
    const o = {
      kind, key, x, y, w, h, alpha: 1, visible: true, flipX: false, tilePositionX: 0, originX: 0.5, originY: 0.5,
      texture: { key }, frame: { width: 100, height: 50 }, plays: 0,
    } as FakeObj;
    const self = o as unknown as Record<string, unknown>;
    Object.assign(self, {
      setOrigin: (ox: number, oy = ox) => ((o.originX = ox), (o.originY = oy), o),
      setDepth: () => o,
      setPosition: (nx: number, ny: number) => ((o.x = nx), (o.y = ny), o),
      setSize: (nw: number, nh: number) => ((o.w = nw), (o.h = nh), o),
      setDisplaySize: (nw: number, nh: number) => ((o.w = nw), (o.h = nh), o),
      setFillStyle: () => o,
      setAlpha: (a: number) => ((o.alpha = a), o),
      setVisible: (v: boolean) => ((o.visible = v), o),
      setFlipX: (f: boolean) => ((o.flipX = f), o),
      setTexture: (k: string) => ((o.key = k), (o.texture = { key: k }), o),
    });
    if (kind === 'sprite') {
      const anim = { name: '', isPlaying: false };
      o.anim = anim;
      Object.assign(self, {
        scene: { anims: { exists: (k: string) => sheets.has(k) } },
        anims: { getName: () => anim.name, get isPlaying() { return anim.isPlaying; } },
        play: (k: string) => ((anim.name = k), (anim.isPlaying = true), (o.plays += 1), o),
        stop: () => ((anim.isPlaying = false), o),
      });
    }
    made.push(o);
    return o;
  };
  const bound = (self: unknown) => { if (self !== scene.add) throw new Error('factory called without its scene.add'); };
  const scene = {
    add: {
      rectangle: (x: number, y: number, w: number, h: number) => obj('rect', x, y, w, h),
      // Phaser's factories need their `this`: calling one detached threw in the real engine, so these do too.
      image(this: unknown, x: number, y: number, key: string) { bound(this); return obj('image', x, y, 100, 50, key); },
      tileSprite: (x: number, y: number, w: number, h: number, key: string) => obj('tile', x, y, w, h, key),
      sprite(this: unknown, x: number, y: number, key: string) { bound(this); return obj('sprite', x, y, 100, 50, key); },
    },
    textures: { exists: loaded },
    anims: { exists: (k: string) => sheets.has(k) },
  } as unknown as PiecesScene;
  return { scene, made };
}

const OPTS = {
  seed: 1,
  scale: 1,
  solids: [{ x: 0, y: 1900, w: 4000, h: 100 }],
  bounds: { widthPx: 4000, heightPx: 2000 },
  spawn: { x: 200, y: 700 },
};

function artWorld() {
  return createWorld({
    ...OPTS,
    checkpoints: [{ x: 1000, y: 1700, w: 96, h: 192 }],
    vents: [{ x: 1500, y: 1700, w: 96, h: 192, launch: 30, period: 100, onTicks: 50, offset: 0 }],
    ledges: [
      { x: 100, y: 800, w: 200, h: 24, travelX: 400, period: 400 },
      { x: 2000, y: 1500, w: 200, h: 24, crumbleTicks: 20, respawnTicks: 60 },
      { x: 2600, y: 1500, w: 300, h: 24, belt: 2 },
    ],
    drones: [{ x: 600, y: 1500, travelX: 200, travelY: 0, period: 120, offset: 0 }],
    foreman: { x: 2500, y: 1900, arenaMin: 2000, arenaMax: 3500 },
  });
}

describe('14C the pieces layer draws the generated art', () => {
  it('every piece with art gets one art object, and the rect under it is hidden', () => {
    const world = artWorld();
    const { scene, made } = fakeScene(() => true);
    const layer = new PiecesLayer(scene, world);
    layer.create();
    const draws = pieceDraws(world);
    const withArt = draws.filter((d) => d.art !== undefined);
    // checkpoint, vent base, 3 ledges, drone, Foreman: the plume and the health bar stay rects.
    expect(withArt).toHaveLength(7);
    expect(layer.art.filter((a) => a !== null)).toHaveLength(7);
    expect(made.filter((o) => o.kind !== 'rect').map((o) => o.key).sort()).toEqual(
      ['belt', 'checkpoint-off', 'drone', 'foreman-walk', 'grate', 'lift', 'vent'].sort(),
    );
    for (const [i, d] of draws.entries()) expect(layer.bodies[i]!.visible).toBe(d.art === undefined);
  });

  it('a missing texture leaves the grey-box rect drawing, never a hole', () => {
    const world = artWorld();
    const { scene, made } = fakeScene((k) => k !== 'grate' && k !== 'foreman-dazed');
    const layer = new PiecesLayer(scene, world);
    layer.create();
    const keys = made.filter((o) => o.kind !== 'rect').map((o) => o.key);
    expect(keys).not.toContain('grate');
    // One Foreman state missing drops all four: a mid-fight swap to a missing key would draw nothing.
    expect(keys).not.toContain('foreman-walk');
    expect(layer.bodies.filter((b) => b.visible).length).toBeGreaterThan(pieceDraws(world).filter((d) => !d.art).length);
  });

  it("the Foreman's texture follows his mode and he is flipped when he faces right", () => {
    const world = artWorld();
    const { scene } = fakeScene(() => true);
    const layer = new PiecesLayer(scene, world);
    layer.create();
    const f = world.foreman!;
    const idx = pieceDraws(world).findIndex((d) => d.art?.key.startsWith('foreman-'));
    const art = layer.art[idx] as unknown as FakeObj;
    for (const mode of ['walk', 'windup', 'charge', 'stunned'] as const) {
      f.mode = mode;
      f.facing = mode === 'charge' ? 1 : -1;
      layer.update();
      expect(art.key).toBe(FOREMAN_ART[mode]);
      expect(art.flipX).toBe(mode === 'charge');
    }
  });

it('the Foreman and the drone play their clips, and a still mode stops the clip and restarts it after', () => {
    const world = artWorld();
    const { scene } = fakeScene(() => true, new Set([...Object.values(FOREMAN_ANIM), DRONE_ANIM]));
    const layer = new PiecesLayer(scene, world);
    layer.create();
    const draws = pieceDraws(world);
    const drone = layer.art[draws.findIndex((d) => d.art?.key === 'drone')] as unknown as FakeObj;
    const art = layer.art[draws.findIndex((d) => d.art?.key.startsWith('foreman-'))] as unknown as FakeObj;
    expect(drone.kind).toBe('sprite');
    expect(drone.anim).toEqual({ name: DRONE_ANIM, isPlaying: true });
    const f = world.foreman!;
    f.mode = 'walk';
    f.moved = true;
    layer.update();
    expect(art.anim).toEqual({ name: 'foreman-stride', isPlaying: true });
    const plays = art.plays;
    layer.update();
    expect(art.plays, 'the same clip every frame is not restarted (it would hold frame 0)').toBe(plays);
    f.mode = 'windup';
    layer.update();
    expect(art.anim!.isPlaying).toBe(false);
    expect(art.key).toBe('foreman-windup');
    f.mode = 'walk';
    f.moved = true;
    layer.update();
    expect(art.anim).toEqual({ name: 'foreman-stride', isPlaying: true });
    // Held at the arena wall (or level with the player) he stands in his still, not a walk on the spot.
    f.moved = false;
    layer.update();
    expect(art.anim!.isPlaying).toBe(false);
    expect(art.key).toBe('foreman-walk');
    f.mode = 'charge';
    layer.update();
    expect(art.anim!.name).toBe('foreman-rush');
  });

  it('with no clip registered the Foreman and the drone hold their stills', () => {
    const world = artWorld();
    const { scene } = fakeScene(() => true);
    const layer = new PiecesLayer(scene, world);
    layer.create();
    world.foreman!.mode = 'walk';
    layer.update();
    const draws = pieceDraws(world);
    for (const key of ['drone', 'foreman-walk']) {
      const o = layer.art[draws.findIndex((d) => d.art?.key === key)] as unknown as FakeObj;
      expect(o.plays, key).toBe(0);
      expect(o.key).toBe(key);
    }
  });

  it('every clip the pieces name is a shipped catalog loop whose PNG holds exactly its frames', () => {
    const sheets = (catalog as { sheets: { key: string; url: string; frameWidth: number; frameHeight: number; frameCount: number; loop: boolean }[] }).sheets;
    for (const key of [...Object.values(FOREMAN_ANIM), DRONE_ANIM]) {
      const row = sheets.find((s) => s.key === key);
      expect(row, key).toBeDefined();
      expect(row!.loop, key).toBe(true);
      const png = readPng(`public/${row!.url}`);
      expect([png.width, png.height], key).toEqual([row!.frameWidth * row!.frameCount, row!.frameHeight]);
      expect(png.data[3], `${key} corner is transparent`).toBe(0);
    }
  });

  it('the lamp stands CHECKPOINT_SINK_PX below the floor line, on the walkway, not on its top edge', () => {
    const world = artWorld();
    const { scene } = fakeScene(() => true);
    const layer = new PiecesLayer(scene, world);
    layer.create();
    const i = pieceDraws(world).findIndex((d) => d.art?.key === 'checkpoint-off');
    const lamp = layer.art[i] as unknown as FakeObj;
    const cp = world.checkpoints[0]!;
    expect(CHECKPOINT_SINK_PX).toBeGreaterThan(0);
    expect(lamp.y).toBe(cp.y + cp.h + CHECKPOINT_SINK_PX);
    const boss = layer.art[pieceDraws(world).findIndex((d) => d.art?.key.startsWith('foreman-'))] as unknown as FakeObj;
    expect(FOREMAN_SINK_PX).toBeGreaterThan(0);
    expect(boss.y).toBe(world.foreman!.y + FOREMAN_SINK_PX);
    expect([lamp.originX, lamp.originY]).toEqual([0.5, 1]);
  });

  it('a reached checkpoint lights, and the belt tread scrolls with the sim tick', () => {
    const world = artWorld();
    const { scene } = fakeScene(() => true);
    const layer = new PiecesLayer(scene, world);
    layer.create();
    const draws = pieceDraws(world);
    const cp = layer.art[draws.findIndex((d) => d.art?.key === 'checkpoint-off')] as unknown as FakeObj;
    const belt = layer.art[draws.findIndex((d) => d.art?.key === 'belt')] as unknown as FakeObj;
    world.checkpoints[0]!.reached = true;
    world.tickCount = 30;
    layer.update();
    expect(cp.key).toBe('checkpoint-on');
    expect(belt.tilePositionX).toBe(-30 * 2);
  });
});

describe('14C each world has its own far backdrop', () => {
  it('World 1 keeps its three layers; Worlds 2 and 3 swap only the far one', () => {
    expect(parallaxLayers().map((l) => l.key)).toEqual(['bg-far', 'bg-mid', 'bg-near']);
    expect(parallaxLayers(0)).toEqual(parallaxLayers());
    expect(parallaxLayers(1).map((l) => l.key)).toEqual(['bg-w2-far', 'bg-mid', 'bg-near']);
    expect(parallaxLayers(2).map((l) => l.key)).toEqual(['bg-w3-far', 'bg-mid', 'bg-near']);
  });

  it('a level key names its world, and the game scene passes it in', () => {
    expect(['level-01', 'level-05', 'level-06', 'level-10', 'level-11', 'level-15', 'menu'].map(worldOfLevel)).toEqual([0, 0, 1, 1, 2, 2, 0]);
    const src = Object.values(import.meta.glob('../../src/scenes/GameScene.ts', { query: '?raw', import: 'default', eager: true }))[0] as string;
    expect(src).toContain('createParallax(this, worldOfLevel(this.levelKey))');
  });
});

describe('14C the dash and the checkpoint have their own sounds', () => {
  it('each edge names its own cue, and the catalog ships a row for it', () => {
    expect(AUDIO_CUES.dashed).toBe('dash');
    expect(AUDIO_CUES.checkpointReached).toBe('checkpoint');
    const keys = (catalog.audio as { key: string }[]).map((r) => r.key);
    expect(keys).toEqual(expect.arrayContaining(['sfx-dash', 'sfx-checkpoint']));
  });
});

describe('14C the shipped art', () => {
  const images = catalog.images as { key: string; url: string }[];
  const png = (key: string) => {
    const row = images.find((i) => i.key === key);
    expect(row, `${key} is not in index.json's images`).toBeDefined();
    return readPng(`public/${row!.url}`);
  };
  const KEYS = ['checkpoint-off', 'checkpoint-on', 'vent', 'lift', 'grate', 'belt', 'drone', ...Object.values(FOREMAN_ART)];

  it.each(KEYS)('%s is catalogued, decodes, and has real transparency', (key) => {
    const img = png(key);
    expect(img.width).toBeGreaterThan(0);
    let clear = 0;
    for (let p = 3; p < img.data.length; p += 4) if (img.data[p] === 0) clear += 1;
    expect(clear, `${key} has no transparent pixel: the chroma key never ran`).toBeGreaterThan(0);
  });

  it('the states of one sprite share one size, so a swap does not make it jump', () => {
    const size = (k: string) => { const i = png(k); return `${i.width}x${i.height}`; };
    expect(new Set(Object.values(FOREMAN_ART).map(size)).size).toBe(1);
    expect(size('checkpoint-on')).toBe(size('checkpoint-off'));
  });
});
