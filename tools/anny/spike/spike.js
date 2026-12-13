// node spike.js MODE   (APP_URL = local copy of the app with window.__NOFACESM=1 and faceSmooth gated on it; GLB_DIR = folder with anny_mMODE.glb)
//  -> loads anny_mMODE.glb in the local app, applies each pose, saves PNGs + posed GLB exports
const {chromium}=require('playwright');const path=require('path');const GLB=process.env.GLB_DIR||path.resolve('.');const POSEF=path.resolve('_pose.json');const URL=process.env.APP_URL||'http://localhost:8770/index.html';const fs=require('fs');const POSES=require('./poses.js');
(async()=>{const m=process.argv[2];const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const p=await b.newPage({viewport:{width:1100,height:1000},acceptDownloads:true});const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',x=>{if(x.type()==='error')errs.push(x.text().slice(0,200))});
await p.addInitScript(()=>{localStorage.setItem('cb-lang','en');localStorage.setItem('cb-welcome-dismissed','1')});
await p.goto(URL);await p.waitForTimeout(1500);
await p.evaluate(()=>{const g=document.querySelector('#languageGate');if(g&&!g.hidden){document.querySelector('input[value=en]').click();document.querySelector('#languageStart').click()}});
await p.setInputFiles('#humFileIn',`${GLB}/anny_m${m}.glb`);
await p.waitForFunction(()=>/Ready|not recognised|Could not/.test(document.querySelector('#humStat').textContent),null,{timeout:120000});
const stat=await p.textContent('#humStat');console.log('mode',m,'|',stat);
await p.click('[data-mode-btn=human]');await p.waitForTimeout(800);await p.evaluate(()=>{const g=document.querySelector('[data-gz=off]');if(g)g.click();const h=document.querySelector('#oHandles');if(h.checked){h.checked=false;h.dispatchEvent(new Event('change'))}});
for(const [name,P] of Object.entries(POSES)){
  const pose={};for(const j in P)pose[j]=P[j];
  fs.writeFileSync(POSEF,JSON.stringify({v:3,mode:'human',pose:Object.assign({head:{}},pose)}));
  await p.setInputFiles('#file',POSEF);await p.waitForTimeout(700);
  await p.click('#frame');
  for(const v of ['front','three','side']){await p.click(`[data-view=${v}]`);await p.waitForTimeout(250);await p.locator('#view').screenshot({path:`m${m}_${name}_${v}.png`})}
  await p.click('[data-tab=view]');const [dl]=await Promise.all([p.waitForEvent('download',{timeout:90000}),p.evaluate(()=>document.querySelector('#glb').click())]);await dl.saveAs(`m${m}_${name}.glb`);
}
console.log('errors',errs);await b.close()})();
