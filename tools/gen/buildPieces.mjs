/**
 * `node tools/gen/buildPieces.mjs` — Phase 14C: the level pieces and the two foes, from raw model output
 * to shipped PNGs in `public/assets/pieces/`.
 *
 * The `buildChrome.mjs` recipe: key measured from the image's OWN border, key out, drop specks,
 * crop to what is left. Unlike the gear, the size is set on ONE axis and the other follows the art's
 * own aspect — `piecesLayer.ts` draws each piece anchored to its sim rect on that axis, so nothing is
 * stretched. Sources resolve through `rawSource.raw()`, which refuses an ambiguous or missing input.
 */

import { writeFileSync, mkdirSync } from 'node:fs';
import { encodePng } from './png.mjs';
import { estimateKeyColour, keyOut, removeSpecks } from './chroma.mjs';
import { crop, downscale, mirrorLoop } from './resize.mjs';
import { raw } from './rawSource.mjs';
import { gateSeam, PASS } from './gates.mjs';

/** World 2 and World 3 get their own `far` backdrop; `mid` and `near` are shared by all three. */
export const BACKDROPS = [
  { src: 'parallax-w2-far', out: 'w2-far' },
  { src: 'parallax-w3-far', out: 'w3-far' },
];

/** Mirrors `MIN_LOOP_VIEWS` in build-world.mjs; shipped-backgrounds.test.ts pins both. */
const MIN_LOOP_VIEWS = 2;

/** The `far` branch of build-world.mjs's `buildParallax`: 1080 tall, mirrored, seam-gated. Read its notes. */
export function buildBackdrop(spec) {
  const source = raw(spec.src);
  const scaled = downscale(source, Math.round((source.width * 1080) / source.height), 1080);
  const looped = mirrorLoop(scaled);
  if (!(looped.width / 1920 >= MIN_LOOP_VIEWS)) throw new Error(`buildPieces: ${spec.out} loops at ${looped.width}px, under ${MIN_LOOP_VIEWS} views`);
  const seam = gateSeam(looped);
  if (seam.status !== PASS) throw new Error(`buildPieces: ${spec.out} fails the seam gate — ${seam.reason}`);
  writeFileSync(`public/assets/backgrounds/${spec.out}.png`, encodePng(looped.width, looped.height, looped.data));
  console.log(`ok  bg-${spec.out.padEnd(12)} ${source.width}x${source.height} -> ${looped.width}x${looped.height}  seam ${seam.status}`);
}

/**
 * `fit` names the axis `size` is measured on; the art's aspect sets the other. `belt` is cut to its
 * evenly repeating middle and mirrored into a seamless horizontal loop, because it is drawn tiled.
 */
export const PIECES = [
  // 288, the character's height: at 192 the owner found the lamp too small beside the player (2026-12-22).
  { src: 'piece-checkpoint-off', out: 'checkpoint-off', fit: 'h', size: 288, group: 'checkpoint' },
  { src: 'piece-checkpoint-on', out: 'checkpoint-on', fit: 'h', size: 288, dropTint: true, group: 'checkpoint' },
  { src: 'piece-vent', out: 'vent', fit: 'w', size: 192 },
  { src: 'piece-lift', out: 'lift', fit: 'w', size: 288 },
  { src: 'piece-grate', out: 'grate', fit: 'w', size: 288 },
  { src: 'piece-belt', out: 'belt', fit: 'h', size: 72, loop: true },
  { src: 'piece-drone', out: 'drone', fit: 'h', size: 144 },
  { src: 'piece-foreman', out: 'foreman-walk', fit: 'h', size: 400, group: 'foreman' },
  { src: 'piece-foreman-windup', out: 'foreman-windup', fit: 'h', size: 400, group: 'foreman' },
  { src: 'piece-foreman-charge', out: 'foreman-charge', fit: 'h', size: 400, group: 'foreman' },
  { src: 'piece-foreman-dazed', out: 'foreman-dazed', fit: 'h', size: 400, group: 'foreman' },
];

/**
 * The states of one sprite are drawn by swapping textures, so they share ONE crop box (the union
 * of their own) and therefore one scale. Cropped one by one, the Foreman shrank about 3.5 % and
 * shifted whenever his steam or his dazed halo widened the box. The edits kept the source framing
 * (every state is the same pixel size), so a box in one source means the same place in the others.
 */
export function unionBox(boxes) {
  const x0 = Math.min(...boxes.map((b) => b.x)), y0 = Math.min(...boxes.map((b) => b.y));
  const x1 = Math.max(...boxes.map((b) => b.x + b.w)), y1 = Math.max(...boxes.map((b) => b.y + b.h));
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

/** The tight box around every pixel with any alpha, or throws: an empty key is a failed key. */
export function opaqueBox(image) {
  let x0 = image.width, y0 = image.height, x1 = -1, y1 = -1;
  for (let y = 0; y < image.height; y += 1) {
    for (let x = 0; x < image.width; x += 1) {
      if (image.data[(y * image.width + x) * 4 + 3] === 0) continue;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  if (x1 < 0) throw new Error('buildPieces: nothing survived the key');
  return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

/**
 * The lit lamp's glow was painted ONTO the magenta field, so its outer ring is a magenta-green mix
 * that no key distance calls background. Brass (r>g>b) and iron (r≈g≈b) never have green below both
 * red and blue by this margin; that mix always does.
 */
export function dropKeyTint(image, margin = 12) {
  const d = image.data;
  for (let p = 0; p < d.length; p += 4) {
    if (d[p] - d[p + 1] > margin && d[p + 2] - d[p + 1] > margin) d[p + 3] = 0;
  }
  return image;
}

export function keyPiece(spec) {
  const image = raw(spec.src);
  const { key } = estimateKeyColour(image);
  const keyed = removeSpecks(spec.dropTint ? dropKeyTint(keyOut(image, { key })) : keyOut(image, { key }));
  return { keyed, key };
}

/**
 * The belt's repeat, in source px: the lag (between a twelfth and a quarter of the width) at which
 * the mean luminance of each column best matches itself shifted, over the middle half of the art.
 */
export function rollerPeriod(image) {
  const lum = [];
  for (let x = 0; x < image.width; x += 1) {
    let s = 0;
    for (let y = 0; y < image.height; y += 1) {
      const i = (y * image.width + x) * 4;
      s += (image.data[i] + image.data[i + 1] + image.data[i + 2]) * (image.data[i + 3] / 255);
    }
    lum.push(s / image.height);
  }
  const a = Math.round(image.width * 0.25), b = Math.round(image.width * 0.75);
  let best = 0, bestErr = Infinity;
  for (let lag = Math.round(image.width / 12); lag <= Math.round(image.width / 4); lag += 1) {
    let err = 0;
    for (let x = a; x < b - lag; x += 1) err += Math.abs(lum[x] - lum[x + lag]);
    err /= b - lag - a;
    if (err < bestErr) { bestErr = err; best = lag; }
  }
  return best;
}

export function buildPiece(spec, { keyed, key }, box = opaqueBox(keyed)) {
  const b = box;
  let art = crop(keyed, b.x, b.y, b.w, b.h);
  if (spec.loop) {
    // A whole number of roller periods from the middle, clear of the rounded end caps. Mirroring
    // was tried first and doubled a cleat and a roller at every join.
    const p = rollerPeriod(art);
    const from = Math.round(art.width * 0.25);
    art = crop(art, from, 0, p * Math.floor((art.width * 0.5) / p), art.height);
  }
  const w = spec.fit === 'w' ? spec.size : Math.round((art.width * spec.size) / art.height);
  const h = spec.fit === 'h' ? spec.size : Math.round((art.height * spec.size) / art.width);
  const scaled = downscale(art, w, h);
  mkdirSync('public/assets/pieces', { recursive: true });
  writeFileSync(`public/assets/pieces/${spec.out}.png`, encodePng(scaled.width, scaled.height, scaled.data));
  console.log(`ok  ${spec.out.padEnd(15)} ${b.w}x${b.h} -> ${scaled.width}x${scaled.height}  key(${key.join(',')})`);
  return scaled;
}

if (process.argv[1]?.endsWith('buildPieces.mjs')) {
  const keyed = PIECES.map(keyPiece);
  const boxes = keyed.map((k) => opaqueBox(k.keyed));
  PIECES.forEach((spec, i) => {
    const mates = PIECES.map((s, j) => (spec.group && s.group === spec.group ? boxes[j] : null)).filter(Boolean);
    buildPiece(spec, keyed[i], spec.group ? unionBox(mates) : boxes[i]);
  });
  for (const spec of BACKDROPS) buildBackdrop(spec);
}
