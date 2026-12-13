const {chromium}=require('playwright');const fs=require('fs');(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});const p=await b.newPage({viewport:{width:900,height:900}});
await p.goto('http://localhost:8767/index.html');await p.waitForFunction(()=>window.__anny&&window.frame,null,{timeout:240000});
if(process.argv[2])await p.evaluate(()=>window.__NOSC=1);await p.evaluate(()=>{const c=document.querySelector('#hideface');c.checked=true;c.dispatchEvent(new Event('change'))});
const r=await p.evaluate(()=>window.__exp());fs.writeFileSync(process.argv[2]?'exp0.json':'exp.json',JSON.stringify(r));console.log(r.P.length/3,r.I.length/3,r.sub);await b.close()})();
