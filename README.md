# CuteBoii's Mannequin

**A free, browser-based 3D mannequin for digital artists.**

Posing tools shouldn't live behind a paywall. Figure-reference apps and the 3D helpers built into paid painting software are the things people on every drawing forum say they *need* — and they're locked behind subscriptions. This project is the other option: open the page, pose a figure, save your reference. No account, no install, no subscription.

> Work in progress, built in spare time. Don't judge it by its current state.

**Live:** https://kongphopcuteboii.github.io/C_Mannequin

## What it does

- **Two figures** — a procedural artist's *Mannequin* with body presets and proportion sliders, and a realistic *Human* built on [Anny](https://github.com/naver/anny): body sliders, presets, and stylised builds from 2 to 6 heads tall, each with its own sculpted head.
- **Posing** — drag the joint dots on the figure, use the rotation gizmo, or use per-joint sliders. Left/right mirroring, copy side-to-side, random pose, undo/redo, and a *pose guard* that keeps joints within human limits.
- **Hands and feet** — wrist bend, forearm twist, finger curl and ankle controls.
- **Import mocap poses (`.bvh`)** — drop in a BVH file (or paste a link) and the figure is retargeted onto it, including hand and foot orientation. Tested with MakeHuman-style skeletons; rigs without finger or toe joints still work, they just skip those parts.
- **Props** — chair, stool, bench, table, box, steps, wall and more, with snapping.
- **Camera & look** — front/side/back/3-4/top views, adjustable field of view, three shading styles, head-unit ruler, floor grid, light controls, light/dark theme.
- **Your work stays yours** — save poses, body configs and whole projects in the browser or as plain files; export a PNG or a GLB.
- **English and Thai** interface.

## Running it

It is a static site with no build step. Any static file server works:

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

Three.js is loaded from a CDN, so it needs an internet connection. The *Human* body data (about 6 MB) is part of the site, in `assets/anny/`.

## For developers

- `js/app.js` — the whole app: scene, rig, IK, pose guard, BVH import, UI.
- `js/translations.js` — Thai strings (keyed by the English text) and status-message patterns.
- `js/anny.js` — the *Human* body engine (generated; see `tools/anny/README.md`), `js/annypack.js` its data loader, `js/config.js` where the data lives.
- `tools/anny/` — how the *Human* body data, heads and rig were made, with the tests.
- Open the page with **`?bvhdebug`** to draw the BVH retargeting skeleton over the figure (useful when a mocap file imports wrongly).

## Credits and licences

- [Three.js](https://threejs.org/) (MIT).
- The *Human* body is built on **Anny** by NAVER Corp. ([naver/anny](https://github.com/naver/anny)). Anny's code is licensed under the Apache License 2.0 ([`LICENSES/Anny-Apache-2.0.txt`](LICENSES/Anny-Apache-2.0.txt)). `js/anny.js` contains a JavaScript port of parts of it, changed for this site: it runs in the browser, and it adds the waist, bust and stylised-build shaping and the faceless head.
- Anny's body data comes from **MakeHuman** assets adapted in [MPFB2](https://github.com/makehumancommunity/mpfb2), and so does the game-engine skeleton and its skin weights. They are released under CC0 1.0 ([`LICENSES/MakeHuman-MPFB2-CC0-1.0.md`](LICENSES/MakeHuman-MPFB2-CC0-1.0.md)).
- The shape reference for the *Buttocks*, *Thigh fullness* and *Thigh back fullness* sliders is ["Outis - Limbus Company bikini"](https://skfb.ly/pNwRX) by lawlietrecluze, licensed under [CC BY 4.0](http://creativecommons.org/licenses/by/4.0/). Only body-shape differences were learned from it.
- The head sculpts for every build are by Cucumb3r.
- Sample poses used while testing the BVH importer come from the MakeHuman community; they are not included in this repository.

_Licence for this project's own code: not chosen yet._

---

*An independent creative tool built to make posing more accessible.*
