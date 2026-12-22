/**
 * Phase 14 foe clips — the submission record (the `CLIP_JOBS` lesson: a parameter typed into a command
 * line and recorded nowhere is how `9:16` shipped). Flags are ASSET-PIPELINE.md §2's prescribed
 * block: 4 s, 720p, `1:1` (the padded anchors are square), no audio, and the end frame set to the
 * start frame because every one of these is a loop.
 *
 * Anchors: `_generated/anchors-padded/<slug>.png`, written by `padPhase14Anchors.mjs`.
 */
export const ENDPOINT = 'bytedance/seedance-2.0/image-to-video';
export const FLAGS = { duration: '4', resolution: '720p', aspect_ratio: '1:1', generate_audio: 'false' };

const CAMERA_AND_FIELD = "CAMERA: the camera is completely locked. It never pans, never zooms, never dollies and never rotates. The subject stays at exactly the same size and stays in the same place in the frame for the whole clip, and is never cropped by any edge. BACKGROUND: perfectly flat uniform chroma green, RGB 0 255 0, edge to edge, for the whole clip. No texture, no speckle, no gradient, no shadow, no floor, no ground line, no platform, no scenery. It stands on nothing and touches nothing.";
const STYLE_TAIL = "RENDERING: detailed high-definition pixel art in the tradition of Owlboy, Blasphemous and Dead\nCells. Dense fine pixel detail and heavy ornamentation on every foreground surface: individual\nrivets, seams, engraved filigree, wear, patina, cracked mortar, bolt heads. Many shading steps\nper material with hand-dithered gradients. Hard edges and crisp dark outlines on every\ngameplay-critical shape.\n\nDO NOT INCLUDE: words, letters, sentences, logos, watermarks, signatures, photorealism, 3D\nrendering, depth of field blur, soft focus, airbrushed gradients, lens flare., background scenery, ground shadow, drop shadow, floor, ground line, platform, interface, health bar, portrait medallion, multiple characters, cropped limbs, camera movement, zoom, text, watermark.";
const FOREMAN = "IDENTITY: this is the same huge iron foreman automaton throughout, seen in three-quarter view facing LEFT - same domed riveted iron head with glowing orange eye slits, same smokestack on his back, same engraved brass shoulder plates, same torn leather apron and belt, same claw hand on his left and big steam hammer on his right, same rusted iron and brass palette. He has EXACTLY two arms and two legs in every single frame and grows no extra limb.";

export const PHASE14_CLIPS = {
  'foreman/walk': {
    slug: 'foreman',
    prompt: `A single continuous shot of THIS EXACT SUBJECT, a huge heavy iron automaton, which walks forward to the LEFT with a slow, ponderous, stomping gait, repeated steadily for the whole clip. Each step is heavy: the leading iron boot lifts, swings forward and slams down flat, and his whole body dips a little on each impact. His hammer arm swings gently with the stride. He completes exactly TWO full strides during the clip, at a slow plodding pace. He does NOT travel across the frame - he walks on the spot, staying in exactly the same place in the frame at exactly the same size. At his point of furthest extension he stays entirely inside the middle 70% of the frame width, with clear green margin visible at both the left and right edges of the frame.\n\n${FOREMAN} ${CAMERA_AND_FIELD}\n\n${STYLE_TAIL}`,
  },
  // r2: r1 (01a29ebe-f581-75d3-bf88-23e4ed81ca6a) puffed steam off the top edge, and swung the hammer
  // out so far the figure's width doubled frame to frame (350 -> 688 px) — it read as flailing, not
  // a run. Steam is now banned and the hammer is pinned to his side.
  'foreman/charge': {
    slug: 'foreman',
    prompt: `A single continuous shot of THIS EXACT SUBJECT, a huge heavy iron automaton, running fast to the LEFT in a low, determined charge. He leans forward with his head down. His legs pump hard in a fast running stride, heavy iron boots pounding. His arms stay tucked in close to his body the whole time: the claw hand is held in front of his chest and the hammer is held tight against his right side, pointing down, and neither arm ever swings out wide. His chest furnace glows bright orange. He completes exactly FOUR full running strides during the clip. He keeps facing LEFT in the same three-quarter view for the entire clip and never turns around. There is NO steam, NO smoke and NO particles anywhere. He does NOT travel across the frame - he runs on the spot, staying in exactly the same place in the frame at exactly the same size. At his point of furthest extension he stays entirely inside the middle 70% of the frame width, with clear green margin visible at the left, right and top edges of the frame.\n\n${FOREMAN} ${CAMERA_AND_FIELD}\n\n${STYLE_TAIL}`,
  },
  'steam-drone/fly': {
    slug: 'steam-drone',
    prompt: `A single continuous shot of THIS EXACT SUBJECT, a small round copper flying drone, hovering in place. Its brass propeller on top spins very fast the whole time, a blur of motion. The whole drone bobs gently up and down and rocks slightly, its little wings tilting, and its claw underneath opens and closes once. It completes exactly TWO full up-and-down bobs during the clip. It does NOT travel across the frame - it hovers on the spot, staying in exactly the same place in the frame at exactly the same size, entirely inside the middle 70% of the frame with clear green margin on every side.\n\nIDENTITY: this is the same copper sphere drone throughout - same riveted copper ball body with one glowing amber eye, same brass propeller on top, same two small copper wings, same small tail fin, same brass claw underneath. ${CAMERA_AND_FIELD.replace('It stands on nothing and touches nothing.', 'It touches nothing.')}\n\n${STYLE_TAIL}`,
  },
};
