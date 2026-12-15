// node t_engine.js : js/anny.js (site, packed data) vs the sandbox page, every mode plus a custom body; positions and triangles must match exactly
// env: SITE (repo root URL, default http://localhost:8772/), SANDBOX (default http://localhost:8767/index.html)
const {chromium}=require('playwright');(async()=>{
const SITE=process.env.SITE||'http://localhost:8772/',SB=process.env.SANDBOX||'http://localhost:8767/index.html';
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']}),errs=[];
const sb=await b.newPage({viewport:{width:900,height:900}}),en=await b.newPage();for(const p of [sb,en])p.on('pageerror',e=>errs.push(e.message));
await sb.goto(SB);await sb.waitForFunction(()=>window.__anny&&window.frame,null,{timeout:240000});
await en.goto(SITE+'index.html');const t0=await en.evaluate(async()=>{const t=performance.now();window.A=await (await import('./js/anny.js')).createAnny('assets/anny/');return performance.now()-t});
console.log('engine ready in',Math.round(t0),'ms');
const cases=[...[0,2,3,4,5,6].map(m=>({m})),{m:0,g:.3,w:.8},{m:4,g:.6,w:.2}];let bad=0;
for(const c of cases){
 await sb.evaluate(({g,w})=>{const set=(id,v)=>{const i=document.querySelector(id);i.value=v;i.dispatchEvent(new Event('input'))};set('#m0',g??1);set('#m3',w??.5)},{...c});
 await sb.click(`#modes button[data-m="${c.m}"]`);await sb.evaluate(()=>{const h=document.querySelector('#hideface');if(!h.checked){h.checked=true;h.dispatchEvent(new Event('change'))}});
 const ex=await sb.evaluate(()=>window.__exp());
 const r=await en.evaluate(({m,g,w})=>{const ph={...A.DEF,gender:g??1,weight:w??.5};const t=performance.now(),o=A.raw({ph,mode:m}),dt=performance.now()-t,B=A.build({ph,mode:m});
  return {P:Array.from(o.P),I:Array.from(o.I),dt,n:A.count,J:Array.from(B.joints.slice(0,6)),h:B.height,hd:B.heads}},{...c});
 let d=0;for(let i=0;i<ex.P.length;i++)d=Math.max(d,Math.abs(ex.P[i]-r.P[i]));const same=ex.P.length===r.P.length&&d===0&&ex.I.length===r.I.length&&ex.I.every((v,i)=>v===r.I[i]);if(!same)bad++;
 console.log(JSON.stringify(c),same?'IDENTICAL':'DIFF max '+d,'| build',Math.round(r.dt),'ms | verts',r.n,'| H',r.h.toFixed(3),'heads',r.hd.toFixed(2))}
console.log('errors',errs,'mismatches',bad);await b.close();process.exit(bad||errs.length?1:0)})();
