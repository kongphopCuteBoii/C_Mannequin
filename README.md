# CuteBoii's Mannequin

**A free, browser-based 3D mannequin for digital artists.**

Posing tools shouldn't live behind a paywall. Figure-reference apps and the 3D helpers built into paid painting software are the things people on every drawing forum say they *need* — and they're locked behind subscriptions. This project is the other option: open the page, pose a figure, save your reference. No account, no install, no subscription.

> Work in progress, built in spare time. Don't judge it by its current state.

**Live:** https://kongphopcuteboii.github.io/C_Mannequin

## What it does

- **Two figures** — a procedural artist's *Mannequin* with body presets and proportion sliders, and an optional morphable *Human* model.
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

Three.js is loaded from a CDN, and *Human* mode downloads its model at runtime, so those parts need an internet connection.

## For developers

- `js/app.js` — the whole app: scene, rig, IK, pose guard, BVH import, UI.
- `js/translations.js` — Thai strings (keyed by the English text) and status-message patterns.
- `js/config.js` — where the external *Human* model is loaded from.
- Open the page with **`?bvhdebug`** to draw the BVH retargeting skeleton over the figure (useful when a mocap file imports wrongly).

## Credits and licences

- [Three.js](https://threejs.org/) (MIT).
- The *Human* model and its underwear layer are loaded from the [`kblood/CharacterCreator`](https://github.com/kblood/CharacterCreator) repository; check that repository for its licence before redistributing the model.
- Sample poses used while testing the BVH importer come from the MakeHuman community; they are not included in this repository.

_Licence for this project's own code: not chosen yet._

---

*An independent creative tool built to make posing more accessible.*
