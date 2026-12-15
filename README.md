# CuteBoii's Mannequin

**A free, browser-based 3D mannequin for digital artists.**

Posing tools shouldn't live behind a paywall. Figure-reference apps and the 3D helpers built into paid painting software are the things people on every drawing forum say they *need*, and yet they're locked behind subscriptions. This project is the other option: open the page, pose a figure, save your reference. No account, no install, no subscription.

> Work in progress, built in spare time. Don't judge it by its current state.

**Live:** https://kongphopcuteboii.github.io/C_Mannequin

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
