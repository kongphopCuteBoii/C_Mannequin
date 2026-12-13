const {chromium}=require('playwright');const fs=require('fs');(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});const p=await b.newPage({viewport:{width:900,height:900}});
await p.goto('http://localhost:8767/index.html');await p.waitForFunction(()=>window.__anny&&window.frame,null,{timeout:240000});
await p.evaluate(()=>{window.__NOSC=1;window.__NOFAIR=1;window.__CRI=0});for(const m of [0,2,3,4,5,6]){await p.click(`#modes button[data-m="${m}"]`);await p.evaluate(()=>{const c=document.querySelector('#hideface');if(!c.checked){c.checked=true;c.dispatchEvent(new Event('change'))}});
 fs.writeFileSync(`expb_${m}.json`,JSON.stringify(await p.evaluate(()=>window.__exp())))}
await b.close()})();
