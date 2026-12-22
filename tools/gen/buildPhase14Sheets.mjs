/**
 * `node tools/gen/buildPhase14Sheets.mjs` — cuts the Phase 14 foe clips (`phase14Clips.mjs`) into
 * one-row sprite sheets under `public/assets/pieces/sheets/`.
 *
 * The same steps as `build-clips.mjs` + `build-assets.mjs`, on the shared modules, for subjects
 * that are drawn by `piecesLayer.ts` rather than `EnemyLayer` and so have no slug bounds file:
 *  1. one cycle is found with `chooseCycleWindow` on silhouette masks (never even sampling: that
 *     ships two strides in a one-stride sheet);
 *  2. those source frames are keyed with `borderKey`/`keyOut`/`removeSpecks`;
 *  3. every frame is cropped to ONE box (the union over the cycle, so the figure never pops), placed
 *     so frame 0 sits where the still sits in its own image, and scaled to the still's height — the
 *     sheet replaces the still in a `stand`/`centre` fit, so scale and foot line must agree;
 *  4. gates: loop wrap and motion floor (`gates.mjs`), and no figure within EDGE_MARGIN of the
 *     video frame (Seedance's own crop, the Phase 5 defect).
 *
 * Prints each sheet's catalog row. Timing is AUTHORED (`cadenceTicks`): these are loops, and a loop
 * has no simulation window (`src/render/animTiming.ts`, owner decision 2026-08-13).
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { chooseCycleWindow } from './sampler.mjs';
import { decodePng, encodePng, readPng } from './png.mjs';
import { borderKey, keepLargestComponent, keyOut, removeSpecks } from './chroma.mjs';
import { crop, downscale } from './resize.mjs';
import { gateLoopWrap, gateMotionFloor, PASS } from './gates.mjs';
import { opaqueBox } from './buildPieces.mjs';

const PROBE = 160;
const EDGE_MARGIN = 8;
const VIDEO_DIR = '_generated/phase14/video';
const OUT_DIR = 'public/assets/pieces/sheets';

/** key, clip stem, the still it replaces, frames, authored fps. */
export const SHEETS = [
  // footLock: every frame's lowest opaque row is moved to the cell's bottom. The clips drift and bob, and
  // without it the walk's feet rose 1-12 px and the charge's 0-16 px off the floor frame to frame.
  { key: 'foreman-stride', stem: 'foreman-walk', still: 'foreman-walk', frames: 12, fps: 10, footLock: true },
  // The charge clip puffs steam off the top of the frame: the body alone is kept (a grounded pose, so
  // keepLargestComponent is allowed — chroma.mjs), and the edge gate then measures the body.
  { key: 'foreman-rush', stem: 'foreman-charge', still: 'foreman-charge', frames: 8, fps: 20, bodyOnly: true, footLock: true },
  { key: 'drone-fly', stem: 'steam-drone-fly', still: 'drone', frames: 12, fps: 12 },
];

/** Same rule as `animTiming.cadenceTicks`: whole ticks per frame, so every frame holds evenly. */
export const cadenceTicks = (frames, fps) => frames * Math.max(1, Math.round(60 / fps));

function clipFor(stem) {
  const hit = existsSync(VIDEO_DIR) && readdirSync(VIDEO_DIR).find((f) => f.startsWith(`${stem}-`) && f.endsWith('.mp4'));
  return hit ? `${VIDEO_DIR}/${hit}` : null;
}

function masks(clip) {
  const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', clip, '-vf', `scale=${PROBE}:${PROBE}`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 1 << 28 });
  const px = PROBE * PROBE;
  return Array.from({ length: Math.floor(raw.length / (px * 3)) }, (_, f) => {
    const m = new Uint8Array(px);
    for (let p = 0; p < px; p += 1) {
      const r = raw[(f * px + p) * 3], g = raw[(f * px + p) * 3 + 1], b = raw[(f * px + p) * 3 + 2];
      m[p] = g > 90 && g > r + 40 && g > b + 40 ? 0 : 1;
    }
    return m;
  });
}

function frameAt(clip, n, dir) {
  const out = `${dir}/${String(n).padStart(3, '0')}.png`;
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', clip, '-vf', `select=eq(n\\,${n})`, '-vsync', '0', '-frames:v', '1', '-pix_fmt', 'rgb24', out]);
  return readPng(out);
}

/** Move the figure down so its lowest opaque row is the cell's last row. Rows above fill transparent. */
export function plantFeet(cell) {
  const { width: w, height: h, data } = cell;
  let gap = 0;
  for (let y = h - 1; y >= 0; y -= 1, gap += 1) {
    let hit = false;
    for (let x = 0; x < w && !hit; x += 1) hit = data[(y * w + x) * 4 + 3] > 128;
    if (hit) break;
  }
  if (gap === 0 || gap >= h) return cell;
  const out = new Uint8ClampedArray(data.length);
  out.set(data.subarray(0, (h - gap) * w * 4), gap * w * 4);
  return { width: w, height: h, data: out };
}

export function buildSheet(spec) {
  const clip = clipFor(spec.stem);
  if (!clip) return { key: spec.key, skipped: 'no clip yet' };
  const ms = masks(clip);
  const px = PROBE * PROBE;
  const diff = (i, j) => { let d = 0; for (let p = 0; p < px; p += 1) if (ms[i][p] !== ms[j][p]) d += 1; return d / px; };
  const win = chooseCycleWindow(diff, { sourceFrames: ms.length, frames: spec.frames });
  if (!win) throw new Error(`${spec.key}: no window closes — INDETERMINATE, not packed`);

  const tmp = `_generated/phase14/frames/${spec.stem}`;
  mkdirSync(tmp, { recursive: true });
  const keyed = win.indices.map((n) => {
    const f = frameAt(clip, n, tmp);
    const k = removeSpecks(keyOut(f, { key: borderKey(f) }));
    return spec.bodyOnly ? keepLargestComponent(k, 'walk') : k;
  });
  const boxes = keyed.map(opaqueBox);
  const W = keyed[0].width, H = keyed[0].height;
  const ux0 = Math.min(...boxes.map((b) => b.x)), uy0 = Math.min(...boxes.map((b) => b.y));
  const ux1 = Math.max(...boxes.map((b) => b.x + b.w)), uy1 = Math.max(...boxes.map((b) => b.y + b.h));
  const edge = Math.min(ux0, uy0, W - ux1, H - uy1);
  if (edge < EDGE_MARGIN) throw new Error(`${spec.key}: figure ${edge}px from the video edge (< ${EDGE_MARGIN}) — cropped by the model`);

  const still = readPng(`public/assets/pieces/${spec.still}.png`);
  const sb = opaqueBox(still);
  // Source frame 0 IS the anchor (it is the start image), and every clip of one subject shares its
  // anchor — so scaling from it gives the walk and the charge one scale, where the window's own first
  // frame (crouched, mid-stride) would make the sheets differ in size.
  const anchor = frameAt(clip, 0, tmp);
  const anchorBox = opaqueBox(removeSpecks(keyOut(anchor, { key: borderKey(anchor) })));
  const scale = sb.h / anchorBox.h;
  // Frame 0's figure sits at the same offset from the cell centre as the still's figure from its own.
  const stillOff = sb.x + sb.w / 2 - still.width / 2;
  const centre = boxes[0].x + boxes[0].w / 2 - stillOff / scale;
  const half = Math.ceil(Math.max(centre - ux0, ux1 - centre));
  const cx0 = Math.max(0, Math.round(centre - half)), cw = Math.min(W - cx0, 2 * half);
  // Foot line: the still is cut at its figure's base, so the sheet is cut at the cycle's lowest row.
  const cw2 = Math.round(cw * scale), ch2 = Math.round((uy1 - uy0) * scale);
  const scaled = keyed.map((k) => downscale(crop(k, cx0, uy0, cw, uy1 - uy0), cw2, ch2));
  const cells = spec.footLock ? scaled.map(plantFeet) : scaled;

  const wrap = gateLoopWrap(cells), motion = gateMotionFloor(cells);
  if (wrap.status !== PASS || motion.status !== PASS) throw new Error(`${spec.key}: ${wrap.reason}; ${motion.reason}`);

  const sheet = new Uint8ClampedArray(cw2 * cells.length * ch2 * 4);
  cells.forEach((c, i) => {
    for (let y = 0; y < ch2; y += 1) sheet.set(c.data.subarray(y * cw2 * 4, (y + 1) * cw2 * 4), (y * cw2 * cells.length + i * cw2) * 4);
  });
  mkdirSync(OUT_DIR, { recursive: true });
  writeFileSync(`${OUT_DIR}/${spec.key}.png`, encodePng(cw2 * cells.length, ch2, sheet));
  const simTicks = cadenceTicks(spec.frames, spec.fps);
  return {
    key: spec.key, clip, window: { start: win.start, length: win.length, indices: win.indices },
    scale: +scale.toFixed(4), edge, wrap: wrap.reason, motion: motion.reason,
    row: { key: spec.key, url: `assets/pieces/sheets/${spec.key}.png`, frameWidth: cw2, frameHeight: ch2, frameCount: cells.length, simTicks, fps: (cells.length * 60) / simTicks, loop: true, derivedFrom: 'authored' },
  };
}

if (process.argv[1]?.endsWith('buildPhase14Sheets.mjs')) {
  for (const spec of SHEETS) console.log(JSON.stringify(buildSheet(spec)));
}
