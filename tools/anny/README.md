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
