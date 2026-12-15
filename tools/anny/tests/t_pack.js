// node t_cmp.js URL PREFIX : export every mode (hide face on) -> PREFIX_m.json, plus timing and page errors
const {chromium}=require('playwright');const fs=require('fs');(async()=>{const [url,pre]=process.argv.slice(2);
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});const p=await b.newPage({viewport:{width:900,height:900}});
const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',x=>{if(x.type()==='error')errs.push(x.text().slice(0,200))});
const t0=Date.now();await p.goto(url);await p.waitForFunction(()=>window.__anny&&window.frame,null,{timeout:240000});console.log(pre,'ready in',Date.now()-t0,'ms');
for(const m of [0,2,3,4,5,6]){await p.click(`#modes button[data-m="${m}"]`);await p.evaluate(()=>{const c=document.querySelector('#hideface');if(!c.checked){c.checked=true;c.dispatchEvent(new Event('change'))}});
 fs.writeFileSync(`${pre}_${m}.json`,JSON.stringify(await p.evaluate(()=>window.__exp())))}
console.log(pre,'errors',errs);await b.close()})();
