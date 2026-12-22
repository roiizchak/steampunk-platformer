# Phase 14C — art and audio generations

**Approved by the owner on 2026-12-21** (*"Run the batch"*), against a proposal for about 40
generations costing about $7, inside the Phase 14 art budget of **$40**. Every figure below is a
**quote** from `genmedia pricing` (nano-banana-pro: $0.15/image at 2K, the `/edit` endpoint is
the same; stable-audio-3 small SFX: $0.0206/clip). None is an invoice *(4.9)*.

**Spent: 21 nano-banana-pro requests and 2 stable-audio-3 requests, $2.59 quoted at most.**

| Item | Requests | Quoted |
|---|---|---|
| 13 kept images | 13 | $1.95 |
| 1 discarded image (`windup` v2) | 1 | $0.15 |
| 4 edits refused before inference (`file_download_error`: the upload's JSON was passed where its URL belonged) | 4 | $0 *(rejected before inference)* |
| 3 `charge` edits answered `422 no_media_generated` | 3 | ≤ $0.45 *(whether a 422 bills is unverified; counted as billed)* |
| 2 kept SFX | 2 | $0.04 |
| **Total** | **23** | **≤ $2.59** |

The batch came in far under the ~$7 proposal because only the World 2 and 3 **far** layers were
generated. `queueCatalog` loads every image at boot and one world's three layers are 18.4 MB, so a
full set per world would have added ~37 MB of download and ~130 MB of decoded texture. Each new far
layer is 6.5–6.9 MB, **+13.4 MB of boot payload in total**. `mid` and `near` are shared.

Sizes are the raw files' own pixels, read off the PNG, never off the job record (it reports
`width: null`, *vault 4.11*). Inputs not listed are the STYLE.md §2 locked defaults:
`resolution 2K`, `output_format png`, `num_images 1`. Prompts are in
`_generated/world/<slug>.prompt.txt`, and job records in `_generated/world/<slug>.json`.

## Images

| Slug | Endpoint | request_id | Seed | Non-default inputs | Quoted | Shipped as | Kept | Raw size |
|---|---|---|---|---|---|---|---|---|
| `piece-checkpoint-off` | `fal-ai/nano-banana-pro` | `01a29a2a-ea28-7c31-be07-018f62204d9e` | 20260804 | `aspect_ratio 9:16` | $0.15 | `pieces/checkpoint-off.png` 54×192 | ✅ kept | 1536x2752 |
| `piece-checkpoint-on` | `fal-ai/nano-banana-pro/edit` | `01a29a2d-b92f-7ef2-9e7a-780be7f50e11` | 20260804 | `aspect_ratio 9:16`, `image_urls` = the off lamp | $0.15 | `pieces/checkpoint-on.png` 54×192 | ✅ kept · glow ring keyed by `dropKeyTint` | 1536x2752 |
| `piece-vent` | `fal-ai/nano-banana-pro` | `01a29a2b-977d-7be0-9c98-4dbb4cb7decb` | 20260804 | `aspect_ratio 21:9` | $0.15 | `pieces/vent.png` 192×63 | ✅ kept | 3168x1344 |
| `piece-lift` | `fal-ai/nano-banana-pro` | `01a29a2b-99a9-7132-a73c-24fdbc6dfba9` | 20260804 | `aspect_ratio 21:9` | $0.15 | `pieces/lift.png` 288×70 | ✅ kept | 3168x1344 |
| `piece-grate` | `fal-ai/nano-banana-pro` | `01a29a2b-9bd8-7632-ab34-da73a2512b44` | 20260804 | `aspect_ratio 21:9` | $0.15 | `pieces/grate.png` 288×61 | ✅ kept | 3168x1344 |
| `piece-belt` | `fal-ai/nano-banana-pro` | `01a29a2b-9e05-76b3-af52-a2e9daa8e4ff` | 20260804 | `aspect_ratio 21:9` | $0.15 | `pieces/belt.png` 139×72 | ✅ kept · a whole number of roller periods, tiled | 3168x1344 |
| `piece-drone` | `fal-ai/nano-banana-pro` | `01a29a2b-a008-7f91-b230-91353f9b695f` | 20260804 | `aspect_ratio 4:3` | $0.15 | `pieces/drone.png` 149×144 | ✅ kept | 2400x1792 |
| `piece-foreman` | `fal-ai/nano-banana-pro` | `01a29a2b-a1e5-7762-9e8e-ea6d882e3fb2` | 20260804 | `aspect_ratio 2:3` | $0.15 | `pieces/foreman-walk.png` 271×400 | ✅ kept | 1696x2528 |
| `piece-foreman-windup` | `fal-ai/nano-banana-pro/edit` | `01a29a2d-c2e2-7030-8eeb-c6b24b50aa06` | 20260804 | `aspect_ratio 2:3`, `image_urls` = the Foreman | $0.15 | `pieces/foreman-windup.png` 271×400 | ✅ kept · its steam is cut flat where it met the frame edge (accepted) | 1696x2528 |
| `piece-foreman-charge` | `fal-ai/nano-banana-pro/edit` | `01a29a32-6859-76d0-9237-8a34553414d5` | 20260804 | `aspect_ratio 2:3`, `image_urls` = the Foreman | $0.15 | `pieces/foreman-charge.png` 271×400 | ✅ kept · 4th attempt, reworded; the pose barely changed, the chest grille glows | 1696x2528 |
| `piece-foreman-dazed` | `fal-ai/nano-banana-pro/edit` | `01a29a2d-d578-7a00-a49d-12aa84b24cd9` | 20260804 | `aspect_ratio 2:3`, `image_urls` = the Foreman | $0.15 | `pieces/foreman-dazed.png` 271×400 | ✅ kept | 1696x2528 |
| `parallax-w2-far` | `fal-ai/nano-banana-pro` | `01a29bfa-cb27-7503-88a3-de49c064b26f` | 20260804 | `aspect_ratio 21:9` | $0.15 | `backgrounds/w2-far.png` 5092×1080 | ✅ kept · World 2 gear works, cool blue-grey (STYLE §5 rule two) | 3168x1344 |
| `parallax-w3-far` | `fal-ai/nano-banana-pro` | `01a29bfa-cd69-76a0-bed9-5d4b0ac0eb04` | 20260804 | `aspect_ratio 21:9` | $0.15 | `backgrounds/w3-far.png` 5092×1080 | ✅ kept · World 3 clock towers at night | 3168x1344 |
| `piece-foreman-windup` v2 | `fal-ai/nano-banana-pro/edit` | *none: the job record came back with `request_id: ""`* | 20260804 | as v1, plus "small puffs kept inside the frame" | $0.15 | `_generated/world/discarded/piece-foreman-windup-v2-no-request-id.png` | ❌ discarded: its steam still met the top edge, and keeping v1 kept one framing for all four states | 1696x2528 |

## Audio

| Cue | Endpoint | request_id | Seed | Inputs | Quoted | Shipped as | Kept |
|---|---|---|---|---|---|---|---|
| `dash` | `fal-ai/stable-audio-3/small/sfx/text-to-audio` | `01a29c02-fbd8-7490-a161-588fbc607652` | 71401 | `duration 8`, `output_format wav`; prompt: *a brass steam piston firing hard and a pressurised valve blasting a short burst of steam, sharp mechanical clank then a fast rushing whoosh, immediate loud attack, dry, close microphone* | $0.0206 | `audio/dash.wav`, gain 0.2292 | ✅ |
| `checkpoint` | same | `01a29c02-fe1e-7573-a72b-db8cd311ba30` | 71402 | as above; prompt: *a large brass steam valve wheel turned open in a Victorian factory, a heavy metal clunk then a rising hiss of steam and a single warm brass bell chime, immediate loud attack, dry, close microphone* | $0.0206 | `audio/checkpoint.wav`, gain 1 | ✅ ⚠️ its master peaks at −16.1 dBFS, so the gain is capped at 1 and it plays below its −5 target |

Masters are in `_generated/audio/<cue>-<request_id>.wav`, and the job JSON is in `_generated/audio/log/<cue>.json`.

## Not generated, from the proposal

- **Music beds for World 2 and 3, and boss music.** Per-world bed selection touches the bed-adoption
  logic in `src/game/audio.ts` and the browser-measured 7.2 stack. Left for its own change.
- **The Foreman's stomp and charge sounds.** The sim has no edge for "charge started", and adding
  one is a `TickEvents` change. His defeat already plays `kill` (`enemyKilled` fires on his last hit).
- **A drone hum** needs a looping positional source. No such thing exists in the audio manager yet.
- **New World 2/3 tiles.** The tile sheet is shared, and `mid`/`near` carry the factory look.

## Clips (sprite sheets), 2026-12-22

Seedance `bytedance/seedance-2.0/image-to-video`, the ASSET-PIPELINE.md §2 block: `duration 4`,
`resolution 720p`, `aspect_ratio 1:1`, `generate_audio false`, `end_image_url` = the anchor (all
loops). Anchors: the keyed stills composited onto a 2048² chroma-green field
(`tools/gen/padPhase14Anchors.mjs`; Foreman at fill 0.5, drone at 0.42). Prompts: `tools/gen/phase14Clips.mjs`.
Cut by `tools/gen/buildPhase14Sheets.mjs` (cycle window, key, one union box, scaled so the clip's source
frame 0 — the anchor itself — matches the still: both Foreman sheets share one scale, 0.7975).

| Clip | request_id | Quoted | Shipped as | Kept |
|---|---|---|---|---|
| `foreman/walk` | `01a29eb8-850b-70d3-ac51-1db2bb42d06e` | ~$1.19 | `pieces/sheets/foreman-stride.png`, 12 × 360×402, 10 fps | ✅ window 16–48 of 97; wrap 0.0415 within 0.0972 |
| `steam-drone/fly` | `01a29ebe-fcd2-7d00-a40b-893540dce5d9` | ~$1.19 | `pieces/sheets/drone-fly.png`, 12 × 150×174, 12 fps | ✅ window 16–52; wrap 0.0295 within 0.1100 |
| `foreman/charge` r1 | `01a29ebe-f581-75d3-bf88-23e4ed81ca6a` | ~$1.19 | `_generated/phase14/video/discarded/` | ❌ steam ran off the top edge, and the hammer swung out so far the figure's width doubled frame to frame (350 → 688 px) |
| `foreman/charge` r2 | `01a29ec3-823f-7fb0-9f7b-25115cd34978` | ~$1.19 | `pieces/sheets/foreman-rush.png`, 8 × 563×391, 20 fps | ✅ ⚠️ window 59–76; wrap 0.0108 within 0.1262. He still twists side to side within a stride and the hammer shows on alternate frames: for the owner's playtest |

**Clips total: 4 generations, ~$4.76 quoted** at the $1.19 per clip invoiced in Phase 5 (`genmedia
pricing` returned 404 this session). The windup and dazed modes keep their stills.
