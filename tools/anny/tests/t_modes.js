const {chromium}=require('playwright');(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});const p=await b.newPage({viewport:{width:1100,height:860}});
const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
await p.goto('http://localhost:8767/index.html');await p.waitForFunction(()=>document.querySelector('#modes'),null,{timeout:240000});await p.waitForTimeout(1500);
const hide=process.argv[2]==='hide';if(hide){await p.check('#hideface')}
for(const m of [2,3,4,5,6,0]){await p.click(`#modes button[data-m="${m}"]`);await p.waitForTimeout(300);
 const o=await p.evaluate(()=>[document.querySelector('#scales output').textContent,sFlip.textContent,sMax.textContent,document.querySelector('#sh').disabled]);
 console.log(`mode ${m||'full'}: ${o[0]}  flips ${o[1]} stretch ${o[2]} heightLocked ${o[3]}`);await p.locator('#view').screenshot({path:`md_${hide?'h':''}${m}.png`})}
console.log('errors',errs.slice(0,3));await b.close()})();
