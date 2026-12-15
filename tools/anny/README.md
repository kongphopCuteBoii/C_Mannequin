# Anny human model: working files

Source material for the upcoming *Human* model (based on NAVER's Anny). Nothing here is loaded by the site yet.

## What is here

- `sandbox/`: the slider stress-test page (`index.html`, `body.txt`, `meta.json`). Serve the folder with `python3 -m http.server 8767` and open it.
- `heads/user/`: head + upper-neck sculpts by Cucumb3r.
  - `head_neck_{full,2h,3h,4h,5h,6h}.obj` are the per-mode heads that are live in the sandbox.
  - `candidate1.obj`, `candidate2.obj` and `first_head.obj` are earlier versions.
- `heads/export/`: the head + neck pieces exported from the model. Users sculpt on these, and the matcher uses them as the reference.
  - `by_mode/`: one per mode.
  - `anny_head_neck_v2.obj`: the shared topology.
- `pipeline/`: Python scripts (numpy, scipy).
  - `build_modes.py`: plugs the per-mode heads in. It keeps every vertex of the sculpt exact, lets only the cut-edge ring settle, fills the body under the cut with a smooth bending-minimal surface, and writes `meta.face.sculptM`.
  - The other scripts are earlier steps for the face, cut and presets.
- `tests/`: Playwright scripts that drive the sandbox on port 8767.
  - `t_modes.js`: heights, flipped triangles and stretch per mode.
  - `t_fmode.js`: update time.
  - `t_look.js` / `t_neck.js`: renders.
  - `t_expbm.js` / `t_expm.js`: vertex exports per mode.

## Rebuilding the per-mode heads

1. Serve `sandbox/` on port 8767.
2. In a work folder that has a copy of `sandbox/meta.json` under `sandbox/`, run `node t_expbm.js` and `node t_expm.js`. They write `expb_*.json` and `expm_*.json`.
3. Run `python3 path/to/pipeline/build_modes.py out.json .035 0,2,3,4,5,6`.

`out.json` is the new `meta.json`. On 13 Dec 2026 this reproduced the live sculpt data exactly.

## Credits and licences

- Anny by NAVER Corp.: code under the Apache License 2.0. The MakeHuman assets it builds on (MPFB2, Face Units) are CC0 1.0. The body data in `sandbox/` is derived from Anny's model data.
- The shape reference for the Buttocks and Thigh sliders is ["Outis - Limbus Company bikini"](https://skfb.ly/pNwRX) by lawlietrecluze, licensed under [CC BY 4.0](http://creativecommons.org/licenses/by/4.0/). Only body-shape differences were learned from it. This credit must stay visible wherever those sliders ship.
- The head sculpts in `heads/user/` are by Cucumb3r.

## Posing spike (`spike/`)

This checks whether the faceless, per-mode Anny body poses in the real app.

- `rig_reg.py` builds Anny with MakeHuman's game-engine rig (53 bones, CC0 weights). Anny places its joints from helper geometry that our body mesh does not have, so the script learns, for each joint, a weighted average of nearby surface vertices (weights sum to 1). It fits these against 300 random adult phenotypes. The result is `rig_ge.npz`, with a median joint error under 2 mm.
  - Needs Anny + torch. Point `ANNY_WHEEL` at the unpacked wheel.
- `build_glb.py MODE OUT.glb` writes the live per-mode mesh (from `tests/t_expt.js` exports) as a skinned GLB:
  - Anny's skin weights map 1:1 onto the base vertices (same vertex order).
  - Subdivision and face-patch vertices get their weights by diffusion.
  - Each vertex keeps its 4 strongest bones.
- `spike.js MODE` loads that GLB through the app's "Load .glb file…" and applies the poses in `poses.js`. It saves PNGs and the app's posed GLB export.
  - The app copy needs its face flattening (`faceSmooth`) switched off, or it reshapes the sculpted heads.
- `damage.py` and `hot.py` compare the posed exports with rest: edge stretch, crushed triangles, folds.

Result (13 Dec 2026):
- The app recognises the rig in every mode ("game-engine rig", no missing joints) and poses with no errors.
- In the hardest pose (arms straight up), 0.83% of triangles have an edge stretched over 2x, against 0.66% for the current live model, in the same places.

## Web packing (`pipeline/pack.py`, `web/annypack.js`)

`pack.py SANDBOX_DIR RIG_NPZ EXPORT_JSON OUT_DIR` turns `sandbox/body.txt` + `meta.json` (9.3 MB) into gzipped binaries the site can load (6.3 MB). `EXPORT_JSON` is any `tests/t_expt.js` export; only its triangle list is used.

- `body.<hash>.bin.gz`: the body data.
- `meta.<hash>.bin.gz`: a JSON header plus typed arrays. It also carries the posing rig from `spike/rig_ge.npz` (bone names, parents, skin weights, joint regressors).
- `manifest.json`: names the current files. The hashed names let browsers cache them forever. Only the manifest is re-checked.

`annypack.js` loads them in the browser (`loadAnnyPack(dir)`, with download progress), unzipping with `DecompressionStream`.

The output lives in `assets/anny/`. `tests/t_pack.js URL PREFIX` exports every mode. On 14 Dec 2026, the packed sandbox gave bit-identical meshes to the original in all six modes, with no page errors.

## Site engine (`js/anny.js`)

`web/make_engine.py sandbox/index.html ../../js/anny.js` generates the module from the sandbox page. It copies the engine code exactly and leaves out the page, three.js and the UI. Edit the sandbox, then regenerate; never edit `js/anny.js` by hand.

```js
const A = await createAnny('assets/anny/', bytes => ...);   // ~1 s after download
const B = A.build({ph, loc, bust, waist, cm, mode});        // 40-120 ms
// B.position (Float32Array, Y-up, metres), B.joints (53 x 3), B.height, B.heads
// A.index, A.skinIndex / A.skinWeight (4 per vertex), A.labels / A.parents (game-engine rig), A.DEF, A.PRESET, A.SEC ...
```

The faceless, subdivided body has 44,526 vertices. `make_engine.py` finds the engine code by marker lines (`const arr=`, `function solve(`, ...), so edits to the sandbox can move lines freely.

Speed (14 Dec 2026): the face smoothing and blank-face solver read flat typed arrays instead of nested arrays and Maps. The arithmetic order is unchanged, and 18 reference bodies (every mode, plus random sliders) are bit-identical before and after. One rebuild takes ~35 ms on a desktop and ~150 ms on a 4x-throttled CPU (a mid-range phone). The site rebuilds at most once per frame while a slider is dragged. `tests/t_engine.js` runs every mode plus custom bodies and checks the engine against the sandbox page. On 14 Dec 2026, positions and triangles were bit-identical in every case, with no page errors.

## Site QA (`tests/qa/`)

`t_qa.js` drives the whole site in a headless browser. It covers both figures, all six builds, presets, the detailed slider filter, credits, undo/redo, BVH import (`qa_pose.bvh` is a small hand-written test file), GLB/PNG export, saved projects and autosave across a reload, loading a user's rigged GLB and going back to Anny, Thai, and a phone-sized screen. It also fails on any page error or failed request. On 14 Dec 2026 it passed 24/24.
