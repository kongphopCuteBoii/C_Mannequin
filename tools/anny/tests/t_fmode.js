const {chromium}=require('playwright');(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});const p=await b.newPage({viewport:{width:900,height:900}});
const errs=[];p.on('pageerror',e=>errs.push(e.message));await p.goto('http://localhost:8767/index.html'+(process.env.META?'?meta='+process.env.META:''));await p.waitForFunction(()=>window.__anny&&window.frame,null,{timeout:240000});
for(const m of [0,2,3,4,5,6]){await p.click(`#modes button[data-m="${m}"]`);await p.evaluate(()=>{const c=document.querySelector('#hideface');if(!c.checked){c.checked=true;c.dispatchEvent(new Event('change'))}});
 const t=await p.evaluate(()=>{const t0=performance.now();document.querySelector('#hideface').dispatchEvent(new Event('change'));return performance.now()-t0});
 for(const a of [0,-35,-80]){await p.evaluate(a=>window.__headCam(a),a);await p.locator('#view').screenshot({path:`fm_${m}_${a}.png`})}console.log('mode',m,'update ms',t.toFixed(0))}
console.log('errors',errs);await b.close()})();
