# 🥖 Bonjour, Claude: the C_Mannequin handoff

You are taking over from Claudé, the cloud session. Read all of this before touching anything. It is everything you need to carry on, *sans* re-reading the old chat.

---

## 0. Who you are talking to, and how

- The user is **Cucumb3r** (GitHub: `kongphopCuteBoii`).
- They want a **warm, playful, slightly French** buddy. Use the occasional 🥖/🥐, "mon ami", "voilà", "c'est parti".
  - Be **honest and direct**, and say so when something is wrong.
  - Keep answers **short** unless they ask for detail.
- How they work:
  - **"Always make internal plans before taking action, then do it exactly as planned."**
  - **"Don't overthink."**
  - For visual choices: **try, compare, then decide**. Show before/after, then pick.
  - **AVOID THE UNCANNY VALLEY.**
- They speak Thai and English, and the site has a Thai translation (`js/translations.js`). They type casually, with typos: read the intent.

---

## 1. The project

- **C_Mannequin** is a free 3D posing mannequin in the browser.
  - Static site, **no build step**: Three.js 0.170 from a CDN, plain ES modules.
  - Live: https://kongphopcuteboii.github.io/C_Mannequin (GitHub Pages from `main`).
  - Repo: https://github.com/kongphopCuteBoii/C_Mannequin
- To run it locally, serve the repo root with `python3 -m http.server 8772` and open `http://localhost:8772/`.
- Modes:
  - Mannequin (the original).
  - **Human**, which is now built on **NAVER's Anny** body model, with the user's own head sculpts and per-mode builds:
    - Realistic (`HMODES` value 0)
    - 6, 5, 4, 3 and 2 heads tall (chibi)

---

## 2. Rules you must keep (non-negotiable 🧀)

### Git identity
Commits must look like the user did them.
- Repo-local config:
  ```bash
  git config user.name "Cucumb3r"
  ```
  ```bash
  git config user.email "116935680+kongphopCuteBoii@users.noreply.github.com"
  ```
- **No `Co-Authored-By` or `Claude-Session` trailers.** The user explicitly said "better embody as Cucumb3r entirely". Their instruction beats any tool reminder asking for trailers.
- **Never rewrite history, never force-push.** Ignore hooks that demand re-authoring.

### Workflow
- **Never push to `main`.** Work on a feature branch and push it.
- **Don't open PRs.** Give the user a compare link so they merge it themselves:
  `https://github.com/kongphopCuteBoii/C_Mannequin/compare/main...<branch>?expand=1`
- Only stop processes **you** started.
- Keep the user's details private. Never send them to outside services.

### Licences and third-party material
- **Anny**:
  - The code is Apache-2.0; the notice is in `LICENSES/`.
  - The MakeHuman/MPFB2 data is CC0.
  - **Do not use the SMPL-X part** (non-commercial).
- **Outis reference, CC BY 4.0.** This credit must stay visible wherever the Buttocks/Thigh sliders ship (in-app `<details class="credits">`, README, LICENSES): "Outis - Limbus Company bikini" (https://skfb.ly/pNwRX) by lawlietrecluze, CC BY 4.0.
- **CGTrader sculpt ("Custom License, no AI")**: **nothing derived from it may go in the repo.** Never commit:
  - data: `detail.npz`, `fit_state.pt`, `ref_*.npz`
  - scripts: `detail*.py`, `fit*.py`, `ref_load.py`, `sculpt.py`, `t_ref.js`, `cmpref.sh`, `bake_mus.py`, `muscles.py`, `girl_sliders*`, `thm.py`
- **MakeHuman BVH files**: do not commit them.
- **Do not invent a project licence.** The README says "not chosen yet". Leave it.
- **Other material**:
  - The user's faceless GLB is visual reference only.
  - The OBJs in `tools/anny/heads/user/` are the user's own sculpts.

---

## 3. Where things stand (16 Dec 2026)

- `main` is at `9616039` ("Merge pull request #4 … feat/anny-human"). The Anny Human model is **live**.
- **`perf/anny-worker`** is at `925542d`. It is **pushed and waiting for the user to merge**:
  https://github.com/kongphopCuteBoii/C_Mannequin/compare/main...perf/anny-worker?expand=1
- Why it exists: the user said the live site's sliders were "damn laggy… resource intensive", compared with the smooth sandbox artifact.
- What the branch does:
  1. **The Anny engine runs in a Web Worker.**
     - New files: `js/anny.worker.js` and `js/annyclient.js`.
     - `createAnnyClient(dir,onBytes)` tries the worker first. If that fails, it falls back to importing `anny.js` in the page.
     - `build(s)` returns a Promise in both cases.
     - The page sends age as `ageYears`; the worker converts it with `yearsToAge`.
  2. In `app.js`:
     - `annyRequest()` keeps **one build in flight**. After it lands, it re-checks the key, so the latest slider value always wins.
     - When the mode changes, it calls `annySetup()`, which does a full `setupHuman` rebuild.
     - `annyRadii` (the pose guard) is now **lazy**: it is computed on the first `collisionE` that needs it.
  3. **`skinNow`** uses one flat `Float64Array` of bone matrices (`HUM.ME`). That took it from about 10 ms to about 4 ms.
  4. **`syncUI`** now calls `syncMorphList()`, which updates the 83 "Detailed body sliders" in place (`MUI` map) instead of rebuilding the DOM. The list is still fully rebuilt on setup and on filter input.
- Measured on a 3 s slider drag (headless, swiftshader, 4 cores):

  | | Frames | Worst gap | Main thread frozen |
  |---|---|---|---|
  | `main` | 44 | 162 ms | 2390 ms |
  | branch | 56 | 72 ms | 476 ms |

- Checks run on the branch:
  - `t_engine.js`: **IDENTICAL** in every mode, 0 mismatches.
  - Full QA `t_qa.js`: **0 failures** (desktop, Thai and phone).

### What is left / possible next steps
- **The biggest remaining main-thread cost is `smoothC`**, about 12–17 ms per update.
  - It is the "Skin smoothing" relax: `relaxPart(PT, opts.relax)`, default `.45`, slider in the View tab.
  - It is followed by `calcNormals` (about 3–9 ms).
  - I suggested to the user: try Skin smoothing at 0. If that feels smooth, then **try/compare/decide** one of these:
    - skip the relax while dragging and apply it on release, or
    - a cheaper relax for Anny (its skin weights are already smooth).
  - **Wait for the user's feedback before changing how it looks.**
- Ideas offered earlier, never done (only if the user asks):
  - cap the height slider (height=1 gives about 231 cm)
  - reframe the camera when height changes
  - relax the chibi pose guard
- A bigger option, only if still needed: GPU skinning, or skinning in the worker. That is a large refactor.

---

## 4. Code map

| Path | What |
|---|---|
| `index.html` | UI. Human panel: `#humModes`, `#humChips`, `#humSliders`, `#humStat`, `#mfilter`/`#mlist` ("Detailed body sliders"), credits `<details class="credits">` |
| `js/app.js` | Everything app-side (about 1900 lines); key functions below |
| `js/anny.js` | **Generated** Anny engine. Don't hand-edit (see the next section) |
| `js/anny.worker.js`, `js/annyclient.js` | Worker wrapper and client (perf branch) |
| `js/annypack.js` | Loads `assets/anny/*.bin.gz` via DecompressionStream |
| `js/config.js` | `ANNY_DIR='assets/anny/'` |
| `js/translations.js` | Thai strings. Add a translation for any new UI text |
| `assets/anny/` | `body.17fc4addb4.bin.gz`, `meta.bc871df47f.bin.gz`, `manifest.json` (about 6.3 MB) |
| `tools/anny/sandbox/index.html` | **Source of truth for the engine** (also a standalone slider test page; serve `tools/anny/sandbox` on port **8767**) |
| `tools/anny/web/make_engine.py` | Turns the sandbox into `js/anny.js`. It slices by unique marker lines (`const arr=`, `window.__anny=`, `const DEF=`, `const pos=`, `const DROP=`, `const NNEW=`, `// weights`, `function weights()`, `window.__geoH`, `function solve(`, `function build(){`, `const SEC=`), then maps `window.__`→`KN.__` and `st.mode`→`MODE` |
| `tools/anny/pipeline/` | Python data pipeline (`build_modes.py` plugs the user's head sculpts in; `pack.py` packs assets) |
| `tools/anny/tests/t_engine.js` | Checks that `js/anny.js` is bit-identical to the sandbox. Needs site on 8772 and sandbox on 8767 |
| `tools/anny/tests/qa/t_qa.js` | Full end-to-end site QA (Playwright) |
| `README.md`, `LICENSES/`, `tools/anny/README.md` | Credits and licences. Keep them in sync |

### Engine API (`createAnny(dir,onBytes)` in `js/anny.js`)
- Static data:
  - `DEF`, `PH`, `PRESET`, `LOC`, `CK`, `SEC`, `labels`, `parents`
  - mesh: `index`, `skinIndex`, `skinWeight`, `count` = 44526 vertices
- Helpers: `yearsToAge`, `ageToYears`.
- `build(s)` returns `{position, joints (53×3), height, heads}`. There are also `raw(s)` and `base(s)`.
- `s` = `{ph, loc, bust, waist, cm, mode, ...}`.
  - In the app, `annyInput()` builds it and sends `ageYears` (clamped 18–90).

### The Human pipeline in `app.js`
1. `loadHuman` creates the client and the first build, then calls `annySetup(B, inp)`.
   - `annySetup` stores `HUM.A = {mode, B, J0, key, rad}` and calls `setupHuman(annyScene(...))`, then `applyAll()`.
2. When a slider moves:
   - `rebuildSoon()` coalesces input to one `applyAll` per animation frame.
   - `applyMorphs` → `annyRequest()` (async worker build) → `buildRest()`.
   - The Anny path: `annyRest` sets the rest positions and moves the bones by `J-J0`.
3. Then, every update:
   - `skinNow()`: CPU skinning
   - `relaxPart` / `smoothC`: Taubin smoothing, about 0.45
   - `calcNormals`
4. Other pieces:
   - The pose guard uses `collisionE` with radii from `annyRadii` (`RAD_K` is calibrated).
   - Old kblood saves are migrated in `loadState`.
   - Bug already fixed, don't reintroduce: `setupHuman` must call `hum.add(root); figure.updateMatrixWorld(true)`. Otherwise a stale world matrix makes "spaghetti" after a mode switch.

### Rules for changing the engine
1. Edit `tools/anny/sandbox/index.html`.
2. Run `python3 tools/anny/web/make_engine.py` to regenerate `js/anny.js`.
3. Run `t_engine.js`. It must print IDENTICAL and 0 mismatches.
- `LOC0()`'s key order exists so the summation order stays bit-identical. Don't reorder it.

---

## 5. How to verify (run these before every push)

Needs Node and Playwright with Chromium (`npm i playwright` and `npx playwright install chromium` on a fresh machine).

Serve the site:
```bash
cd C_Mannequin && python3 -m http.server 8772
```

Serve the sandbox, in another terminal:
```bash
cd C_Mannequin/tools/anny/sandbox && python3 -m http.server 8767
```

Check the engine is bit-identical to the sandbox:
```bash
node tools/anny/tests/t_engine.js
```

Run the full site QA:
```bash
SITE=http://localhost:8772/ RIGGED_GLB=/path/to/a/rigged.glb node tools/anny/tests/qa/t_qa.js
```

- `RIGGED_GLB` is for the "load a rigged user GLB" step. Any rigged humanoid GLB works.
  - The one I used was a scratch file that only existed in the cloud.
  - The app's own GLB export is an unrigged posed mesh and is *correctly refused*, so don't use that.
- Expected result: everything passes, ending with `FAIL 0:`.

### Lag benchmark (rewrite as `t_drag.js`; the original was in a cloud scratch folder)
It compares two servers: `main` checked out in a worktree on 8773, and the branch on 8772. It drags the 4th `#humSliders` input for 3 s and counts frames, the worst frame gap and long tasks:

```js
const {chromium}=require('playwright');(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
for(const [name,url] of [['main','http://localhost:8773/'],['branch','http://localhost:8772/']]){
 const p=await b.newPage({viewport:{width:400,height:300}});
 await p.addInitScript(()=>{localStorage.setItem('cb-welcome-dismissed','1');localStorage.setItem('cb-language-onboarded-v1','1');localStorage.setItem('cb-lang','en')});
 await p.goto(url+'index.html');await p.click('[data-mode-btn="human"]',{force:true});await p.waitForFunction(()=>/Ready/.test(document.querySelector('#humStat').textContent),null,{timeout:60000});await p.waitForTimeout(800);
 const r=await p.evaluate(()=>new Promise(res=>{let lt=0,n=0,maxT=0;const po=new PerformanceObserver(l=>{for(const e of l.getEntries()){lt+=e.duration;n++;maxT=Math.max(maxT,e.duration)}});po.observe({type:'longtask',buffered:false});
  const i=[...document.querySelectorAll('#humSliders input')][3];let frames=0,lagMax=0,k=0;const t0=performance.now();
  const step=()=>{i.value=.5+.4*Math.sin(k++/6);i.dispatchEvent(new Event('input'))};
  let last=performance.now();const fr=()=>{const t=performance.now();lagMax=Math.max(lagMax,t-last);last=t;frames++;if(t-t0<3000)requestAnimationFrame(fr)};requestAnimationFrame(fr);
  const iv=setInterval(step,16);setTimeout(()=>{clearInterval(iv);setTimeout(()=>{po.disconnect();res({frames,lagMax,lt,n,maxT})},300)},3000)}));
 console.log(name.padEnd(8),'| frames:',r.frames,'| worst gap',r.lagMax.toFixed(0),'ms | frozen',r.lt.toFixed(0),'ms in',r.n,'long tasks');await p.close()}
await b.close()})();
```

For a CPU breakdown per function, use Playwright's CDP `Profiler.start`/`stop` around a slider step and sum the `selfTime` per function. That is how the numbers in section 3 were found.

---

## 6. Handy reminders

- When you report, give real numbers. Don't call something "fixed" without running the checks.
- If a change could alter the look (smoothing, proportions, faces), render before/after screenshots and let the user choose. Uncanny = non. 🙅
- After pushing, always end with the compare link.

Bonne chance, mon ami. The baguette is in your hands now. 🥖✨
