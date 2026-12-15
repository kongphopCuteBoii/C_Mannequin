const {chromium}=require('playwright');(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});const p=await b.newPage({viewport:{width:1100,height:1300}});
await p.goto('http://localhost:8767/index.html'+(process.env.META?'?meta='+process.env.META:''));await p.waitForFunction(()=>window.__anny&&window.frame,null,{timeout:240000});
const mode=process.argv[2],V=JSON.parse(process.argv[3]||'{}'),out=process.argv[4]||'lk';
await p.evaluate(v=>{for(const k in v)window['__'+k]=v[k]},V);
if(mode!=='0')await p.evaluate(m=>document.querySelector(`button[data-m="${m}"]`).click(),mode);
await p.evaluate(()=>{const c=document.querySelector('#hideface');c.checked=true;c.dispatchEvent(new Event('change'))});
const views=[[0,0],[-45,0],[-90,0],[-135,0],[-40,-35],[0,-45]];let k=0;
for(const [y,pt] of views){await p.evaluate(([y,pt])=>window.__headCam(y,pt),[y,pt]);await p.locator('#view').screenshot({path:`${out}_${k++}.png`})}
await b.close()})();
