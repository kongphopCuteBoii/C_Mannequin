// The page's handle on the Anny engine: runs it in a Web Worker (js/anny.worker.js), or in the page if workers can't load modules.
// build(input) returns a Promise of {position, joints, height, heads}.
export async function createAnnyClient(dir,onBytes){
  try{return await viaWorker(dir,onBytes)}
  catch(err){console.warn('[FORM] Anny worker unavailable, building in the page instead:',err);return inPage(dir,onBytes)}
}
function viaWorker(dir,onBytes){
  return new Promise((resolve,reject)=>{
    const w=new Worker(new URL('./anny.worker.js',import.meta.url),{type:'module'}),wait=new Map;let id=0,ready=false;
    w.onerror=e=>{if(!ready){w.terminate();reject(e.message||'worker failed to start')}else console.error('[FORM] Anny worker:',e.message)};
    w.onmessage=e=>{const m=e.data;
      if(m.type==='bytes')onBytes&&onBytes(m.b);
      else if(m.type==='ready'){ready=true;resolve({...m.info,worker:true,build(s){return new Promise((res,rej)=>{const k=++id;wait.set(k,{res,rej});w.postMessage({type:'build',id:k,s})})}})}
      else if(m.type==='built'){const p=wait.get(m.id);wait.delete(m.id);p&&p.res(m.B)}
      else if(m.type==='error'){if(!ready){w.terminate();reject(m.msg);return}const p=wait.get(m.id);wait.delete(m.id);p&&p.rej(new Error(m.msg))}};
    w.postMessage({type:'init',dir:new URL(dir,location.href).href});
  });
}
async function inPage(dir,onBytes){
  const {createAnny}=await import('./anny.js'),prep=(A,s)=>({...s,ph:{...s.ph,age:A.yearsToAge(s.ageYears)}});   // same as the worker's
  const A=await createAnny(dir,onBytes);
  return {DEF:A.DEF,PH:A.PH,LOC:A.LOC,CK:A.CK,SEC:A.SEC,labels:A.labels,parents:A.parents,index:A.index,skinIndex:A.skinIndex,skinWeight:A.skinWeight,count:A.count,worker:false,
    build(s){try{return Promise.resolve(A.build(prep(A,s)))}catch(e){return Promise.reject(e)}}};
}
