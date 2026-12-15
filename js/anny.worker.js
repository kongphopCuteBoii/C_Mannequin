// Runs the Anny engine (js/anny.js) off the main thread, so sliders, orbiting and posing stay smooth while bodies are built.
import {createAnny} from './anny.js';
let A=null;
onmessage=async e=>{
  const m=e.data;
  try{
    if(m.type==='init'){
      A=await createAnny(m.dir,b=>postMessage({type:'bytes',b}));
      postMessage({type:'ready',info:{DEF:A.DEF,PH:A.PH,LOC:A.LOC,CK:A.CK,SEC:A.SEC,labels:A.labels,parents:A.parents,index:A.index,skinIndex:A.skinIndex,skinWeight:A.skinWeight,count:A.count}});
    }else if(m.type==='build'){
      const B=A.build(prep(A,m.s));
      postMessage({type:'built',id:m.id,B},[B.position.buffer,B.joints.buffer]);
    }
  }catch(err){postMessage({type:'error',id:m.id,msg:String(err&&err.message||err)})}
};
function prep(A,s){return {...s,ph:{...s.ph,age:A.yearsToAge(s.ageYears)}}}   // the page sends age in years
