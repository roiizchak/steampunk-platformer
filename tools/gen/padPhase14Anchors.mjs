/**
 * `node tools/gen/padPhase14Anchors.mjs` — the Phase 14 foes' clip anchors: the keyed still art,
 * composited onto a square chroma-GREEN canvas with the figure at `fill` of its height.
 *
 * Why square and padded: every unpadded Phase 5 clip came back cut at the edges (clipAnchors.mjs,
 * PADDED_ANCHORS), and Seedance's `1:1` is the ratio ASSET-PIPELINE.md §2 prescribes. Why green: the
 * stills were generated on magenta, but the clip path keys green, and re-keying an already keyed
 * figure onto a known field is exact where asking the video model to hold magenta is not.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from './png.mjs';
import { downscale } from './resize.mjs';
import { PIECES, keyPiece, opaqueBox } from './buildPieces.mjs';
import { crop } from './resize.mjs';

export const PHASE14_ANCHORS = [
  { slug: 'foreman', from: 'foreman-walk', size: 2048, fill: 0.5 },
  { slug: 'steam-drone', from: 'drone', size: 2048, fill: 0.42 },
];

export function padOnGreen(figure, size, fill) {
  const h = Math.round(size * fill);
  const w = Math.round((figure.width * h) / figure.height);
  const scaled = downscale(figure, w, h);
  const data = new Uint8Array(size * size * 4);
  for (let p = 0; p < size * size; p += 1) { data[p * 4 + 1] = 255; data[p * 4 + 3] = 255; }
  const ox = Math.round((size - w) / 2), oy = Math.round((size - h) / 2);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const s = (y * w + x) * 4, d = ((oy + y) * size + ox + x) * 4, a = scaled.data[s + 3] / 255;
      for (let c = 0; c < 3; c += 1) data[d + c] = Math.round(scaled.data[s + c] * a + data[d + c] * (1 - a));
    }
  }
  return { width: size, height: size, data };
}

if (process.argv[1]?.endsWith('padPhase14Anchors.mjs')) {
  mkdirSync('_generated/anchors-padded', { recursive: true });
  for (const a of PHASE14_ANCHORS) {
    const spec = PIECES.find((p) => p.out === a.from);
    const { keyed } = keyPiece(spec);
    const b = opaqueBox(keyed);
    const out = padOnGreen(crop(keyed, b.x, b.y, b.w, b.h), a.size, a.fill);
    writeFileSync(`_generated/anchors-padded/${a.slug}.png`, encodePng(out.width, out.height, out.data));
    console.log(`ok  ${a.slug}  figure ${b.w}x${b.h} -> ${a.size}² at fill ${a.fill}`);
  }
}
