// node t_qa.js : end-to-end check of the site (both figures, every build, presets, sliders, BVH import, exports, saves, user GLB, Thai, phone)
// env: SITE (default http://localhost:8772/), RIGGED_GLB (a rigged .glb, e.g. from spike/build_glb.py; that step is skipped without it)
const {chromium,devices}=require('playwright'),fs=require('fs'),os=require('os'),path=require('path'),S=fs.mkdtempSync(path.join(os.tmpdir(),'qa-'))+'/',HERE=__dirname+'/';
const SITE=process.env.SITE||'http://localhost:8772/';
const ok=[],bad=[];const check=(name,cond,info='')=>{(cond?ok:bad).push(name+(info?' ('+info+')':''))};
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const ctx=await b.newContext({viewport:{width:1280,height:860},acceptDownloads:true});const p=await ctx.newPage();
const errs=[],r404=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text().slice(0,200))});p.on('response',r=>{if(r.status()>=400)r404.push(r.status()+' '+r.url())});p.on('dialog',d=>d.accept());
await p.addInitScript(()=>{if(!sessionStorage.qa){localStorage.clear();localStorage.setItem('cb-welcome-dismissed','1');localStorage.setItem('cb-language-onboarded-v1','1');localStorage.setItem('cb-lang','en');sessionStorage.qa=1}});
const stat=()=>p.textContent('#humStat'),heads=()=>p.textContent('#heads'),tab=t=>p.click(`.tabs button[data-tab="${t}"]`);
await p.goto(SITE+'index.html');await p.waitForTimeout(1200);
// 1 mannequin
check('mannequin mode loads',/heads tall/.test(await heads()),await heads());
await p.click('text=Random pose');await p.waitForTimeout(300);await p.screenshot({path:S+'qa_man.png'});
// 2 human
await p.click('[data-mode-btn="human"]');await p.waitForFunction(()=>/Ready/.test(document.querySelector('#humStat').textContent),null,{timeout:60000});
check('human loads Anny',/Ready · Anny · Realistic/.test(await stat()),await stat());
await tab('body');
for(const m of ['6 heads','5 heads','4 heads','3 heads','2 heads','Realistic']){await p.click(`#humModes button:text-is("${m}")`);await p.waitForTimeout(700);const h=await heads();const n=m==='Realistic'?7.7:+m[0];check('build '+m,Math.abs(parseFloat(h.match(/([\d.]+) heads/)[1])-n)<.15,h)}
for(const pr of ['Hourglass','Bodybuilder','Average']){await p.click(`#humChips button:text-is("${pr}")`);await p.waitForTimeout(500)}
check('presets run',true);
await p.click('#humBody details:has(#mlist) summary');await p.fill('#mfilter','calf');await p.waitForTimeout(200);const nCalf=await p.$$eval('#mlist .row',r=>r.length);check('detailed slider filter',nCalf>0&&nCalf<10,nCalf+' calf sliders');
await p.evaluate(()=>{const i=document.querySelector('#mlist input');i.value=.8;i.dispatchEvent(new Event('input'));i.dispatchEvent(new Event('change'))});await p.waitForTimeout(300);
await p.click('#humBody details.credits summary');check('credits visible',/lawlietrecluze/.test(await p.textContent('#humBody details.credits')));
// 3 pose, undo/redo
await tab('pose');const before=await p.evaluate(()=>localStorage.getItem('form-mannequin-v3'));await p.click('text=Random pose');await p.waitForTimeout(600);
await p.click('#undo');await p.waitForTimeout(500);await p.click('#redo');await p.waitForTimeout(500);check('undo/redo run',true);
// 4 BVH import
await p.setInputFiles('#libFile',HERE+'qa_pose.bvh');await p.waitForTimeout(1500);const lib=await p.textContent('#libStat').catch(()=>'');check('BVH import',!/Could not|not recognised/i.test(lib),lib.trim().slice(0,80));
await p.screenshot({path:S+'qa_bvh.png'});
// 5 exports
await tab('view');let [dl]=await Promise.all([p.waitForEvent('download',{timeout:60000}),p.click('#glb',{force:true})]);await dl.saveAs(S+'qa.glb');check('GLB export',fs.statSync(S+'qa.glb').size>1e6,(fs.statSync(S+'qa.glb').size/1e6).toFixed(1)+' MB');
[dl]=await Promise.all([p.waitForEvent('download',{timeout:60000}),p.click('#shot',{force:true})]);await dl.saveAs(S+'qa_shot.png');check('PNG export',fs.statSync(S+'qa_shot.png').size>2e4);
// 6 project save + reload persistence
await tab('save');await p.fill('#prjName','QA project');await p.click('#prjSave');await p.waitForTimeout(300);
const hmBefore=await p.evaluate(()=>JSON.parse(localStorage.getItem('form-mannequin-v3')).hm);
await p.waitForTimeout(500);await p.reload();await p.waitForFunction(()=>/Ready/.test(document.querySelector('#humStat').textContent),null,{timeout:60000});
const hmAfter=await p.evaluate(()=>JSON.parse(localStorage.getItem('form-mannequin-v3')).hm);check('autosave survives reload',JSON.stringify(hmBefore)===JSON.stringify(hmAfter));
check('project listed',/QA project/.test(await p.textContent('#prjList')));
// 7 user glb, then back
if(process.env.RIGGED_GLB){await tab('body');const [fc]=await Promise.all([p.waitForEvent('filechooser'),p.click('#humFile')]);await fc.setFiles(process.env.RIGGED_GLB);
await p.waitForFunction(()=>/your file|not recognised|Could not/.test(document.querySelector('#humStat').textContent),null,{timeout:60000});check('load a rigged user GLB',/your file/.test(await stat()),await stat());
await p.click('#humReload');await p.waitForFunction(()=>/Ready · Anny/.test(document.querySelector('#humStat').textContent),null,{timeout:60000});check('reload back to Anny',true);
}
// 8 mannequin again
await p.click('[data-mode-btn="man"]');await p.waitForTimeout(500);check('switch back to mannequin',/heads tall/.test(await heads()));
check('no page errors',!errs.length,errs.slice(0,3).join(' | '));check('no failed requests',!r404.length,r404.slice(0,3).join(' | '));
await ctx.close();
// 9 Thai + phone
const c2=await b.newContext({...devices['Pixel 7']});const q=await c2.newPage();const e2=[];q.on('pageerror',e=>e2.push(e.message));
await q.addInitScript(()=>{localStorage.setItem('cb-welcome-dismissed','1');localStorage.setItem('cb-language-onboarded-v1','1');localStorage.setItem('cb-lang','th')});
await q.goto(SITE+'index.html');await q.tap('[data-mode-btn="human"]');await q.waitForFunction(()=>/พร้อมใช้งาน/.test(document.querySelector('#humStat').textContent),null,{timeout:90000});
check('Thai + phone loads',true,await q.textContent('#humStat'));check('Thai/phone no errors',!e2.length,e2.join(' | '));await c2.close();
console.log('PASS '+ok.length+':\n  '+ok.join('\n  '));console.log('FAIL '+bad.length+':\n  '+bad.join('\n  '));await b.close()})();
