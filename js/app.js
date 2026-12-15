import * as THREE from 'three';
import { ANNY_DIR } from './config.js';
import { createAnnyClient } from './annyclient.js';
import { tr } from './translations.js';
import { initWelcome } from './welcome.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {TransformControls} from 'three/addons/controls/TransformControls.js';

/* Human mode: the Anny body (js/anny.js, data in assets/anny/). Credits and licences: README.md and LICENSES/. */
const DEG=Math.PI/180,{lerp,clamp}=THREE.MathUtils;
const V3=THREE.Vector3,Q=THREE.Quaternion;
const $=(s,r=document)=>r.querySelector(s);
const sstep=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
const nm=o=>o.name.toLowerCase().replace(/[^a-z0-9]/g,'');
/* ===================================================================== SCENE */
const view=$('#view');
const renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
view.appendChild(renderer.domElement);
const dom=renderer.domElement;
const scene=new THREE.Scene();
const camera=new THREE.PerspectiveCamera(35,1,.05,100);
const controls=new OrbitControls(camera,dom);
controls.enableDamping=true;controls.dampingFactor=.12;
controls.minDistance=.8;controls.maxDistance=12;controls.maxPolarAngle=Math.PI*.52;

scene.add(new THREE.HemisphereLight(0xe8edf4,0x29221d,1.5));
const key=new THREE.DirectionalLight(0xffead9,2.6);
key.castShadow=true;key.shadow.mapSize.set(2048,2048);
Object.assign(key.shadow.camera,{left:-2.2,right:2.2,top:2.6,bottom:-1.4,near:.5,far:24});
key.shadow.bias=-.0004;key.shadow.normalBias=.02;
scene.add(key,key.target);
const fill=new THREE.DirectionalLight(0xb7cbe5,.9);fill.position.set(-4,2,-3);scene.add(fill);
const rim=new THREE.DirectionalLight(0xffd7ad,1.0);rim.position.set(0,3,-4);scene.add(rim);
const floor=new THREE.Mesh(new THREE.PlaneGeometry(20,20),new THREE.ShadowMaterial({opacity:.38}));
floor.rotation.x=-Math.PI/2;floor.position.y=.001;floor.receiveShadow=true;scene.add(floor);

let grid=null;
function setBg(m){
  const c={dark:['#111315',0x3b3e41,0x25282a],mid:['#5d6368',0x82888d,0x6f757a],light:['#ecebe9',0xc9c7c2,0xdcdad6]}[m]||null;
  scene.background=new THREE.Color(c[0]);
  if(grid){scene.remove(grid);grid.geometry.dispose();grid.material.dispose()}
  grid=new THREE.GridHelper(6,30,c[1],c[2]);grid.visible=opts.grid;scene.add(grid);
}

/* ===================================================================== OPTIONS */
const opts={mode:'man',ground:true,mirror:false,highlight:true,shadows:true,grid:true,ruler:false,handles:true,shading:'clay',bg:'dark',az:35,el:50,fov:35};
function setLight(){
  const a=opts.az*DEG,e=opts.el*DEG,R=8;
  key.position.set(Math.cos(e)*Math.sin(a)*R,.9+Math.sin(e)*R,Math.cos(e)*Math.cos(a)*R);
  key.target.position.set(0,.9,0);
  key.castShadow=opts.shadows;floor.visible=opts.shadows;
}

/* ===================================================================== MATERIALS */
const grad=new THREE.DataTexture(new Uint8Array([70,140,210,255]),4,1,THREE.RedFormat);
grad.minFilter=grad.magFilter=THREE.NearestFilter;grad.needsUpdate=true;
function buildMats(style){
  const col={clay:0xcfc1b0,toon:0xcfc1b0,chalk:0xe8e6e1}[style];
  const jc={clay:0xa89b8b,toon:0xa89b8b,chalk:0xcdcbc6}[style];
  const uc={clay:0x8f8579,toon:0x8f8579,chalk:0xb9b7b2}[style];
  const mk=(c,vc)=>{const m=style==='toon'?new THREE.MeshToonMaterial({color:c,gradientMap:grad}):new THREE.MeshStandardMaterial({color:c,roughness:style==='chalk'?.95:.8});if(vc)m.vertexColors=true;return m};
  const under=mk(uc);under.side=THREE.DoubleSide;
  return {body:mk(col),joint:mk(jc),sel:mk(0xe2a46c),skin:mk(0xffffff,true),under,colBase:new THREE.Color(col)};
}
let mats=buildMats('clay');

/* ===================================================================== MANNEQUIN GEOMETRY */
function seg({rt=1,rb=1,p=2.5,up=false,bump=null,rotate=false}){
  const N=18,pts=[];
  for(let i=0;i<=N;i++){
    const t=i/N,e=Math.abs(2*t-1);
    let r=(rb+(rt-rb)*t)*Math.pow(Math.max(0,1-Math.pow(e,p)),1/p);
    if(bump)r*=1+bump.amt*Math.exp(-Math.pow((t-bump.at)/bump.w,2));
    pts.push(new THREE.Vector2(Math.max(r,1e-4),t));
  }
  const g=new THREE.LatheGeometry(pts,28);
  if(!up)g.translate(0,-1,0);
  if(rotate)g.rotateX(Math.PI/2);
  return g;
}
function eggGeo(){   // faceless head: egg with a narrower jaw
  const N=24,pts=[];
  for(let i=0;i<=N;i++){
    const t=i/N,e=2*t-1,r=Math.sqrt(Math.max(0,1-e*e))*lerp(.64,1,sstep(0,.62,t));
    pts.push(new THREE.Vector2(Math.max(r,1e-4),t));
  }
  return new THREE.LatheGeometry(pts,32);
}
const GEO={
  pelvis:seg({rt:1,rb:.92,p:2.3,up:true}),abdomen:seg({rt:1,rb:.95,p:2.4,up:true}),
  chest:seg({rt:1,rb:.78,p:2.4,up:true}),neck:seg({rt:.92,rb:1,p:2.6,up:true}),
  egg:eggGeo(),
  uarm:seg({rt:1,rb:.78,p:2.6,bump:{at:.6,amt:.08,w:.3}}),farm:seg({rt:1,rb:.62,p:2.6,bump:{at:.72,amt:.10,w:.28}}),
  palm:seg({rt:1,rb:.9,p:2.4}),f1:seg({rt:1,rb:.9,p:2.4}),f2:seg({rt:1,rb:.7,p:2.2}),thumb:seg({rt:1,rb:.8,p:2.3}),
  thigh:seg({rt:1,rb:.6,p:2.6,bump:{at:.68,amt:.06,w:.35}}),shin:seg({rt:.95,rb:.55,p:2.6,bump:{at:.72,amt:.12,w:.25}}),
  foot:seg({rt:.8,rb:1,p:2.2,up:true,rotate:true}),ball:new THREE.SphereGeometry(1,20,14)
};

/* ===================================================================== JOINTS (anatomical limits, shared by both modes)
   Figure faces +Z, up is +Y, the figure's LEFT is +X. Values are rotations about FIGURE axes, relative to a
   straight hanging pose, so the same numbers pose the mannequin and the human. */
const A=(key,label,axis,sign,min,max,lo,hi,def=0)=>({key,label,axis,sign,min,max,lo,hi,def});
const central=(label,short,b,t,u,lo='back',hi='forward')=>({label,short,order:'XZY',dof:[
  A('bend','Bend','x',1,b[0],b[1],lo,hi),A('tilt','Side tilt','z',-1,t[0],t[1],'right','left'),A('turn','Turn','y',1,u[0],u[1],'right','left')]});
const JD={
  head:central('Head','Head',[-40,40],[-30,30],[-50,50],'look up','look down'),
  neck:central('Neck','Neck',[-35,45],[-35,35],[-60,60]),
  chest:central('Chest / ribcage','Chest',[-20,30],[-20,20],[-40,40]),
  lumbar:central('Waist / lower back','Waist',[-30,45],[-30,30],[-35,35]),
  pelvis:central('Hips / pelvis','Hips',[-25,30],[-20,20],[-40,40])
};
for(const side of ['L','R']){
  const s=side==='L'?1:-1;
  const add=(base,label,order,dof)=>{JD[base+side]={label,side,s,order,dof}};
  add('clav','Shoulder blade','XYZ',[A('shrug','Shrug','z',s,-12,35,'down','up'),A('reach','Reach','y',-s,-20,25,'back','forward')]);
  add('shoulder','Shoulder','ZXY',[
    A('raise','Raise sideways','z',s,-10,175,'across','up',8),A('swing','Swing forward / back','x',-1,-60,175,'back','forward'),
    A('twist','Rotate arm','y',-s,-80,90,'palm fwd','palm back')]);
  add('elbow','Elbow','XYZ',[A('bend','Bend','x',-1,0,150,'straight','bent',6),A('twist','Forearm twist','y',-s,-80,80,'palm fwd','palm back')]);
  add('wrist','Wrist & hand','ZXY',[
    A('bend','Wrist bend','z',-s,-70,80,'back of hand','palm side'),A('tilt','Wrist tilt','x',-1,-35,20,'pinky side','thumb side'),
    A('curl','Finger curl','custom',0,0,100,'open','fist',18),A('thumb','Thumb tuck','custom',0,0,100,'out','in',10)]);
  add('hip','Hip','XZY',[
    A('swing','Leg forward / back','x',-1,-30,125,'back','forward'),A('out','Leg out / in','z',s,-25,50,'across','out'),
    A('twist','Rotate leg','y',-s,-45,35,'toes out','toes in')]);
  add('knee','Knee','XYZ',[A('bend','Bend','x',1,0,150,'straight','bent')]);
  add('ankle','Ankle','XZY',[
    A('flex','Toes up / down','x',-1,-50,25,'toes down','toes up'),A('roll','Sole tilt','z',-s,-15,30,'out','in'),
    A('twist','Toes in / out','y',-s,-25,25,'out','in')]);
}
const partner=k=>JD[k].side?k.slice(0,-1)+(JD[k].side==='L'?'R':'L'):null;
const dq={};for(const k in JD)dq[k]=new Q();

/* ===================================================================== BODY SLIDERS */
// Mannequin (procedural) sliders
const BODY=[
 ['Overall',[
  {k:'age',label:'Age',min:0,max:1,def:1,lo:'child',hi:'adult'},
  {k:'height',label:'Height',min:-1,max:1,def:0,lo:'shorter',hi:'taller'},
  {k:'weight',label:'Weight / softness',min:-1,max:1,def:0,lo:'lean',hi:'heavy'},
  {k:'muscle',label:'Muscle',min:0,max:1,def:.3,lo:'soft',hi:'ripped'},
  {k:'head',label:'Head size',min:-1,max:3,def:0,lo:'small',hi:'huge'},
  {k:'legs',label:'Leg length',min:-1,max:1,def:0,lo:'short',hi:'long'}]],
 ['Shape',[
  {k:'shoulders',label:'Shoulder width',min:-1,max:1,def:0,lo:'narrow',hi:'wide'},
  {k:'chest',label:'Ribcage size',min:-1,max:1,def:0,lo:'small',hi:'big'},
  {k:'waist',label:'Waist',min:-1,max:1,def:0,lo:'thin',hi:'thick'},
  {k:'hips',label:'Hips',min:-1,max:1,def:0,lo:'narrow',hi:'wide'},
  {k:'neck',label:'Neck length',min:-1,max:1,def:0,lo:'short',hi:'long'},
  {k:'arms',label:'Arm length',min:-1,max:1,def:0,lo:'short',hi:'long'},
  {k:'ext',label:'Hands & feet',min:-1,max:1,def:0,lo:'small',hi:'big'}]],
 ['Bust',[
  {k:'bust',label:'Bust size',min:0,max:1,def:0,lo:'none',hi:'large'},
  {k:'firm',label:'Bust firmness',min:0,max:1,def:.5,lo:'soft',hi:'firm'},
  {k:'bustY',label:'Bust height',min:-1,max:1,def:0,lo:'lower',hi:'higher'},
  {k:'bustX',label:'Bust spacing',min:-1,max:1,def:0,lo:'close',hi:'apart'},
  {k:'proj',label:'Bust projection',min:-1,max:1,def:0,lo:'flat',hi:'forward'}]]
];
const BODY_DEFS=Object.fromEntries(BODY.flatMap(([,l])=>l).map(d=>[d.k,d]));
const BODY_PRESETS={
  'Average':{},
  'Athletic':{height:.15,muscle:.75,weight:.05,shoulders:.45,chest:.35,waist:-.2,hips:-.15},
  'Curvy':{muscle:.1,weight:.25,shoulders:-.25,waist:-.45,hips:.55,bust:.55,firm:.55,height:-.05},
  'Slim':{muscle:.05,weight:-.6,shoulders:-.2,waist:-.2,bust:.2,height:.05},
  'Heroic':{height:.4,legs:.35,head:-.6,muscle:1,weight:.1,shoulders:.9,chest:.7,waist:-.5,hips:-.3,ext:.25},
  'Child':{age:0,muscle:0},
  'Cartoon':{head:2.4,legs:-.7,arms:-.35,ext:.7,weight:.1,height:-.1}
};

// Human (Anny) sliders. Phenotypes are Anny's own 0..1 axes (age in years, adults only); the rest are this project's extras.
const HSPEC=[
 {k:'gender',label:'Sex',min:0,max:1,def:1,lo:'masculine',hi:'feminine'},
 {k:'age',label:'Age (years)',min:18,max:90,def:25,step:1},
 {k:'height',label:'Height',min:0,max:1,def:.5,lo:'shorter',hi:'taller'},
 {k:'weight',label:'Weight',min:0,max:1,def:.5,lo:'lean',hi:'heavy'},
 {k:'muscle',label:'Muscle',min:0,max:1,def:.5,lo:'soft',hi:'muscular'},
 {k:'proportions',label:'Proportion balance',min:0,max:1,def:.5,lo:'unusual',hi:'ideal'},
 {k:'waist',label:'Waist',min:-1,max:1,def:0,lo:'thin',hi:'thick'},
 {k:'Buttocks',label:'Buttocks',min:-1,max:1.5,def:0,lo:'flat',hi:'round'},
 {k:'Thigh thickness',label:'Thigh fullness',min:-1,max:1.5,def:0,lo:'slim',hi:'full'},
 {k:'Thigh backside',label:'Thigh back fullness',min:-1,max:1.5,def:0,lo:'slim',hi:'full'},
 {k:'cupsize',label:'Cup size',min:0,max:1,def:.5,lo:'small',hi:'large'},
 {k:'bust',label:'Bust',min:-1,max:1.5,def:0,lo:'smaller',hi:'fuller'},
 {k:'firmness',label:'Bust firmness',min:0,max:1,def:.5,lo:'soft',hi:'firm'},
 {k:'african',label:'African',min:0,max:1,def:.5},
 {k:'asian',label:'Asian',min:0,max:1,def:.5},
 {k:'caucasian',label:'Caucasian',min:0,max:1,def:.5}
];
const HGROUPS=[['Overall',['gender','age','height','weight','muscle','proportions']],['Torso & hips',['waist','Buttocks','Thigh thickness','Thigh backside']],['Bust',['cupsize','bust','firmness']],['Ancestry mix',['african','asian','caucasian']]];
const HDEF=Object.fromEntries(HSPEC.map(s=>[s.k,s]));
const HMODES={'Realistic':0,'6 heads':6,'5 heads':5,'4 heads':4,'3 heads':3,'2 heads':2};   // stylised builds (the user's anime height chart), each with its own head sculpt
const HPRESETS={
  'Average':{},
  'Hourglass':{gender:1,weight:.55,waist:-.6,Buttocks:.6,'Thigh thickness':.3,cupsize:.7},
  'Fitness':{gender:1,muscle:.8,weight:.4,waist:-.3,Buttocks:.4,firmness:.8},
  'Slender':{gender:1,height:.65,weight:.3,muscle:.45},
  'Curvy':{gender:1,weight:.7,waist:-.4,Buttocks:.8,'Thigh thickness':.6,cupsize:.75},
  'Athletic ♂':{gender:0,muscle:.85,weight:.5},
  'Bodybuilder':{gender:0,muscle:1,weight:.75}
};

/* ===================================================================== POSE PRESETS */


/* ===================================================================== FIGURE ROOTS */
const figure=new THREE.Group();scene.add(figure);
const mann=new THREE.Group();figure.add(mann);     // procedural mannequin
const hum=new THREE.Group();figure.add(hum);       // third-party human model

/* ===================================================================== MANNEQUIN */
const nodes={},jointPos={},parts=[],pickables=[];
function node(k,parent,pos){const g=new THREE.Group();g.name=k;parent.add(g);nodes[k]=g;jointPos[k]=pos;return g}
function part(jk,parent,kind,geo,fn){
  const m=new THREE.Mesh(geo,mats[kind]);
  m.castShadow=true;m.receiveShadow=true;m.userData={joint:jk,kind};
  parent.add(m);parts.push({m,fn});pickables.push(m);return m;
}
const pelvis=node('pelvis',mann,D=>[0,D.rootY,0]);
part('pelvis',pelvis,'body',GEO.pelvis,D=>({p:[0,-.10,0],s:[.155*D.pw,.20,.105*D.pd]}));
const lumbar=node('lumbar',pelvis,D=>[0,.09*D.tk,0]);
part('lumbar',lumbar,'body',GEO.abdomen,D=>({p:[0,-.05*D.tk,0],s:[.12*D.aw,.20*D.tk,.09*D.ad]}));
const chest=node('chest',lumbar,D=>[0,.15*D.tk,0]);
part('chest',chest,'body',GEO.chest,D=>({p:[0,-.04*D.tk,0],s:[.165*D.cw,.34*D.tk,.112*D.cd]}));
part('chest',chest,'body',GEO.ball,D=>({p:[0,.25*D.tk,0],s:[.2*D.sw,.05,.1*D.cd]}));
for(const sx of [1,-1]) part('chest',chest,'body',GEO.ball,D=>{
  const r=.026+.05*D.bust,sag=.035*D.bust*(1-D.firm);
  return {v:D.bust>.02,p:[sx*.072*D.cw*(1+.45*D.bustX),.185*D.tk+.035*D.bustY-sag,.078*D.cd],s:[r,r*(1-.1*(1-D.firm)),r*(.9+.35*D.proj)]};
});
const neck=node('neck',chest,D=>[0,.28*D.tk,0]);
part('neck',neck,'body',GEO.neck,D=>({p:[0,-.01,0],s:[.05*D.nw,.16*D.nk,.05*D.nw]}));
const head=node('head',neck,D=>[0,.13*D.nk,0]);
part('head',head,'body',GEO.egg,D=>({p:[0,-.06*D.hk,0],s:[.074*D.hk,.22*D.hk,.094*D.hk]}));   // no face, no ears
for(const side of ['L','R']){
  const s=side==='L'?1:-1,K=b=>b+side;
  const cl=node(K('clav'),chest,D=>[s*.035*D.cw,.26*D.tk,0]);
  const sh=node(K('shoulder'),cl,D=>[s*.155*D.sw,-.01,0]);
  part(K('shoulder'),sh,'joint',GEO.ball,D=>({p:[0,0,0],s:[.056*D.ug,.056*D.ug,.056*D.ug]}));
  part(K('shoulder'),sh,'body',GEO.uarm,D=>({p:[0,0,0],s:[.05*D.ug,.30*D.ak,.05*D.ug]}));
  const el=node(K('elbow'),sh,D=>[0,-.30*D.ak,0]);
  part(K('elbow'),el,'joint',GEO.ball,D=>({p:[0,0,0],s:[.041*D.fg,.041*D.fg,.041*D.fg]}));
  part(K('elbow'),el,'body',GEO.farm,D=>({p:[0,0,0],s:[.041*D.fg,.25*D.ak,.041*D.fg]}));
  const wr=node(K('wrist'),el,D=>[0,-.25*D.ak,0]);
  part(K('wrist'),wr,'joint',GEO.ball,D=>({p:[0,0,0],s:[.027*D.fg,.027*D.fg,.027*D.fg]}));
  part(K('wrist'),wr,'body',GEO.palm,D=>({p:[0,0,0],s:[.016*D.ext,.092*D.ext,.040*D.ext]}));
  const fa=node('fa'+side,wr,D=>[0,-.088*D.ext,0]);
  part(K('wrist'),fa,'body',GEO.f1,D=>({p:[0,0,0],s:[.0135*D.ext,.052*D.ext,.0385*D.ext]}));
  const fb=node('fb'+side,fa,D=>[0,-.05*D.ext,0]);
  part(K('wrist'),fb,'body',GEO.f2,D=>({p:[0,0,0],s:[.012*D.ext,.042*D.ext,.034*D.ext]}));
  const th=node('th'+side,wr,D=>[-s*.004,-.02*D.ext,.034*D.ext]);
  part(K('wrist'),th,'body',GEO.thumb,D=>({p:[0,0,0],s:[.012*D.ext,.062*D.ext,.012*D.ext]}));
  const hp=node(K('hip'),pelvis,D=>[s*D.hipX,0,0]);
  part(K('hip'),hp,'joint',GEO.ball,D=>({p:[0,0,0],s:[.078*D.tg,.078*D.tg,.078*D.tg]}));
  part(K('hip'),hp,'body',GEO.thigh,D=>({p:[0,0,0],s:[.087*D.tg,.43*D.lk,.087*D.tg]}));
  const kn=node(K('knee'),hp,D=>[0,-.43*D.lk,0]);
  part(K('knee'),kn,'joint',GEO.ball,D=>({p:[0,0,0],s:[.052*D.cg,.052*D.cg,.052*D.cg]}));
  part(K('knee'),kn,'body',GEO.shin,D=>({p:[0,0,0],s:[.054*D.cg,.42*D.lk,.054*D.cg]}));
  const an=node(K('ankle'),kn,D=>[0,-.42*D.lk,0]);
  part(K('ankle'),an,'joint',GEO.ball,D=>({p:[0,0,0],s:[.034*D.cg,.034*D.cg,.034*D.cg]}));
  part(K('ankle'),an,'body',GEO.foot,D=>({p:[0,-.04*D.e2,-.065*D.ext],s:[.045*D.ext,.04*D.e2,.265*D.ext]}));
}

/* ===================================================================== STATE */
let body={},hm={},hx={},pose={},D={};
const defaultBody=()=>Object.fromEntries(Object.values(BODY_DEFS).map(d=>[d.k,d.def]));
const defaultHm=()=>({...Object.fromEntries(HSPEC.map(s=>[s.k,s.def])),mode:0});
const defaultPose=()=>Object.fromEntries(Object.entries(JD).map(([k,j])=>[k,Object.fromEntries(j.dof.map(d=>[d.key,d.def]))]));

function dims(b){
  const k=(v,a)=>1+v*a,d={},age=b.age;
  d.S=lerp(.6,1,age)*k(b.height,.12)*.948;
  d.hk=lerp(1.35,1,age)*k(b.head,.25);
  d.lk=lerp(.78,1,age)*k(b.legs,.12);
  d.tk=lerp(.9,1,age);
  d.nk=k(b.neck,.4)*lerp(.8,1,age);
  d.ak=lerp(.82,1,age)*k(b.arms,.12);
  d.ext=k(b.ext,.4)*lerp(1.1,1,age);
  d.e2=1+(d.ext-1)*.5;
  const w=b.weight,m=b.muscle*lerp(.35,1,age),lim=k(w,.3);
  d.ug=lim*k(m,.22);d.fg=lim*k(m,.1);d.tg=lim*k(m,.14)*k(b.hips,.08);d.cg=lim*k(m,.12);
  d.nw=k(w,.15)*k(m,.2);
  d.pw=k(w,.2)*k(b.hips,.22);d.pd=k(w,.28)*k(b.hips,.1);
  d.aw=k(w,.38)*k(b.waist,.28);d.ad=k(w,.5)*k(b.waist,.15);
  d.cw=k(w,.15)*k(m,.12)*k(b.chest,.2);d.cd=k(w,.2)*k(m,.08)*k(b.chest,.3);
  d.sw=k(b.shoulders,.25)*k(m,.06);
  d.hipX=.085*k(b.hips,.12)*k(w,.1);
  d.rootY=.08+.85*d.lk;
  d.totalH=d.rootY+.52*d.tk+.13*d.nk+.16*d.hk;
  Object.assign(d,{bust:b.bust*sstep(.75,.95,age),firm:b.firm,bustX:b.bustX,bustY:b.bustY,proj:b.proj});   // bust fades out toward child setting
  return d;
}
function layout(){
  D=dims(body);
  mann.scale.setScalar(D.S);
  for(const k in nodes)nodes[k].position.set(...jointPos[k](D));
  for(const {m,fn} of parts){const r=fn(D);m.position.set(...r.p);m.scale.set(...r.s);m.visible=r.v!==false}
}

/* ===================================================================== HUMAN MODEL STATE */
const HUM={ready:false,rigOK:false,loading:false,body:null,A:null,map:{},drv:[],
  egg:null,eggDirty:false,cut:null,sample:[],jointOfBone:[],headTip:new V3(),headInv:null,col:null,height:1.75,headH:.23,morphCount:0};

const RIGS={
 engine:{name:'game-engine rig',test:['thighl','upperarml','calfl'],
  pelvis:[['pelvis',1]],lumbar:[['spine01',1]],chest:[['spine02',.5],['spine03',.5]],neck:[['neck01',.5],['neck02',.5]],head:[['head',1]],
  clav:s=>[['clavicle'+s,1]],shoulder:s=>[['upperarm'+s,1]],elbow:s=>[['lowerarm'+s,1]],wrist:s=>[['hand'+s,1]],
  hip:s=>[['thigh'+s,1]],knee:s=>[['calf'+s,1]],ankle:s=>[['foot'+s,1]],
  finger:(f,i,s)=>`${f}0${i}${s}`},
 classic:{name:'MakeHuman default rig',test:['upperleg01l','upperarm01l'],
  pelvis:[['spine05',1]],lumbar:[['spine04',.5],['spine03',.5]],chest:[['spine02',.5],['spine01',.5]],neck:[['neck01',1],['neck02',1],['neck03',1]],head:[['head',1]],
  clav:s=>[['clavicle'+s,1]],shoulder:s=>[['upperarm01'+s,1]],elbow:s=>[['lowerarm01'+s,1]],wrist:s=>[['wrist'+s,1]],
  hip:s=>[['upperleg01'+s,1]],knee:s=>[['lowerleg01'+s,1]],ankle:s=>[['foot'+s,1]],
  finger:(f,i,s)=>'finger'+({thumb:1,index:2,middle:3,ring:4,pinky:5}[f])+i+s}
};
function buildMap(prof,swap,all){
  const sfx=s=>swap?(s==='l'?'r':'l'):s,map={swap};
  const find=list=>{const out=[];for(const [n,sh] of list){const b=all.get(n);if(b)out.push({bone:b,share:sh})}const t=out.reduce((a,e)=>a+e.share,0)||1;out.forEach(e=>e.share/=t);return out};
  for(const k of ['pelvis','lumbar','chest','neck','head'])map[k]=find(prof[k]);
  for(const S of ['L','R']){const s=sfx(S.toLowerCase());for(const k of ['clav','shoulder','elbow','wrist','hip','knee','ankle'])map[k+S]=find(prof[k](s))}
  return map;
}

/* ===================================================================== POSE -> ROTATIONS */
const QE=new THREE.Euler(),IDQ=new Q(),tq=new Q();
let EP=pose;
function jointQuat(key,P,out){
  const j=JD[key],p=P[key];let x=0,y=0,z=0;
  for(const d of j.dof){if(d.axis==='custom')continue;const a=d.sign*p[d.key]*DEG;if(d.axis==='x')x+=a;else if(d.axis==='y')y+=a;else z+=a}
  if(key.startsWith('clav')){const sp=P['shoulder'+j.side];z+=j.s*.18*Math.max(0,Math.max(sp.raise,sp.swing)-70)*DEG}
  return out.setFromEuler(QE.set(x,y,z,j.order));
}
/* reach cones: max angle from hanging, by direction (0 = forward, 90 = outward, 180 = backward, -90 = across the body) */
const SHK=[[-180,60],[-135,45],[-90,50],[-45,125],[0,175],[90,175],[135,100],[180,60]];
const HIPK=[[-180,30],[-135,20],[-90,25],[-45,100],[0,125],[45,110],[90,50],[135,40],[180,30]];
const CV=new V3(),CQ=new Q();
const knot=(K,x)=>{for(let i=1;i<K.length;i++)if(x<=K[i][0]){const a=K[i-1],b=K[i];return a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0])}return K[K.length-1][1]};
function coneOK(P,key,K){
  jointQuat(key,P,CQ);CV.set(0,-1,0).applyQuaternion(CQ);
  const th=Math.acos(clamp(-CV.y,-1,1))/DEG;if(th<1)return true;
  return th<=knot(K,Math.atan2(JD[key].s*CV.x,CV.z)/DEG)+.01;
}
function coneLimit(P,key,ka,kb,K){
  if(coneOK(P,key,K))return;
  const a=P[key][ka],b=P[key][kb];let lo=0,hi=1;
  for(let i=0;i<14;i++){const m=(lo+hi)/2;P[key][ka]=a*m;P[key][kb]=b*m;if(coneOK(P,key,K))lo=m;else hi=m}
  P[key][ka]=a*lo;P[key][kb]=b*lo;
}
function sumLim(P,list,key,lo,hi){
  const s=list.reduce((t,k)=>t+P[k][key],0),t=clamp(s,lo,hi);
  if(t!==s){const f=s!==0?t/s:0;for(const k of list)P[k][key]*=f}
}
const EPB={};
function effPose(){
  if(!opts.guard)return pose;
  const P=EPB;
  for(const k in pose){const a=P[k]||(P[k]={});for(const d in pose[k])a[d]=pose[k][d]}
  for(const S of ['L','R']){
    coneLimit(P,'shoulder'+S,'raise','swing',SHK);
    coneLimit(P,'hip'+S,'out','swing',HIPK);
    const h=P['hip'+S];h.swing=Math.min(h.swing,Math.min(125,85+1.2*P['knee'+S].bend));
    const w=P['wrist'+S],nb=w.bend/(w.bend>0?80:70),nt=w.tilt/(w.tilt>0?20:35),r=Math.hypot(nb,nt);
    if(r>1){w.bend/=r;w.tilt/=r}
  }
  for(const k of ['bend','turn','tilt']){
    const L={bend:[-35,75],turn:[-55,55],tilt:[-40,40]}[k],N={bend:[-60,75],turn:[-95,95],tilt:[-55,55]}[k];
    sumLim(P,['lumbar','chest'],k,L[0],L[1]);sumLim(P,['neck','head'],k,N[0],N[1]);
  }
  return P;
}
function computeDeltas(){const P=EP=effPose();for(const key in JD)jointQuat(key,P,dq[key])}
function applyMannPose(){
  for(const key in JD)nodes[key].quaternion.copy(dq[key]);
  for(const side of ['L','R']){
    const s=side==='L'?1:-1,p=EP['wrist'+side],c=p.curl/100,t=p.thumb/100;
    nodes['fa'+side].rotation.set(0,0,-s*c*80*DEG);
    nodes['fb'+side].rotation.set(0,0,-s*c*95*DEG);
    nodes['th'+side].rotation.set(-.35,0,-s*(t*55+c*20)*DEG,'ZXY');
  }
}
function applyHumanPose(){for(const d of HUM.drv)d.bone.quaternion.copy(d.rpInv).multiply(d.get()).multiply(d.ref)}
function applyPose(){
  computeDeltas();
  if(opts.mode==='man')applyMannPose();else if(HUM.rigOK)applyHumanPose();
  figure.updateMatrixWorld(true);
  if(opts.mode==='human'){HUM.dirtySkin=true;HUM.eggDirty=true}
}

/* ===================================================================== GROUND / SIZE */
const box=new THREE.Box3();
function settle(){
  figure.position.y=0;figure.updateMatrixWorld(true);
  if(!opts.ground)return;
  if(opts.mode==='man'){
    box.makeEmpty();mann.traverse(o=>{if(o.isMesh&&o.visible)box.expandByObject(o,true)});
    if(!box.isEmpty())figure.position.y=-box.min.y;
  }else if(HUM.ready&&HUM.bodyP){
    skinNow();
    const o=HUM.bodyP.out,e=hum.matrixWorld.elements;let mn=Infinity;
    for(let i=0;i<o.length;i+=3){const y=e[1]*o[i]+e[5]*o[i+1]+e[9]*o[i+2]+e[13];if(y<mn)mn=y}
    if(isFinite(mn))figure.position.y=-mn;
  }
  figure.updateMatrixWorld(true);
}
const curHeight=()=>opts.mode==='man'?D.totalH*D.S:HUM.height;
function updateHeads(){
  const el=$('#heads');
  if(opts.mode==='man')el.textContent=`≈ ${(D.totalH/(.22*D.hk)).toFixed(1)} heads tall · ${(D.totalH*D.S*100).toFixed(0)} cm`;
  else el.textContent=HUM.ready?`≈ ${(HUM.height/HUM.headH).toFixed(1)} heads tall · ${(HUM.height*100).toFixed(0)} cm`:'';
}
const guideGeo=new THREE.BufferGeometry();
guideGeo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(20*2*3),3));
const guides=new THREE.LineSegments(guideGeo,new THREE.LineBasicMaterial({color:0xd7bfa4,transparent:true,opacity:.5,depthTest:false}));
guides.renderOrder=5;guides.frustumCulled=false;scene.add(guides);
function updateGuides(){
  const unit=opts.mode==='man'?.22*D.hk*D.S:HUM.headH,a=guideGeo.attributes.position.array;
  const n=Math.min(19,Math.ceil(curHeight()/unit-.001)+1);
  for(let i=0;i<n;i++)a.set([-.75,i*unit,0,.75,i*unit,0],i*6);
  guideGeo.attributes.position.needsUpdate=true;guideGeo.setDrawRange(0,n*2);guides.visible=opts.ruler;
}
function applyAll(){
  if(opts.mode==='man')layout();else applyMorphs();
  applyPose();settle();updateHeads();updateGuides();
}

/* ===================================================================== HUMAN: load, CPU skinning, morphs, joint relocation */
const setStat=(t,err)=>{const e=$('#humStat');e.textContent=t;e.classList.toggle('err',!!err)};
HUM.parts=[];HUM.dirtySkin=true;HUM.eggDirty=false;
function rebuildEgg(){HUM.eggDirty=false;if(HUM.ready)skinNow()}   // render loop hook: skins when the pose changed

const HEADG=/mouth|nose|eyes|head|cheeks|ears|neck/i;   // Anny slider groups that would fight the head sculpt: not offered
let ANNY=null;   // the Anny engine (js/anny.js), created on first use
async function loadHuman(src){
  if(HUM.loading)return;
  HUM.loading=true;setStat('Loading human model…');
  try{
    if(src&&src.file){
      const loader=new GLTFLoader(),g1=await new Promise((res,rej)=>src.file.arrayBuffer().then(b=>loader.parse(b,'',res,rej)));
      HUM.A=null;setupHuman(g1);
    }else{
      if(!ANNY)ANNY=await createAnnyClient(ANNY_DIR,b=>setStat(`Loading body data… ${(b/1048576).toFixed(1)} MB`));
      const inp=annyInput();annySetup(await ANNY.build(inp),inp);
    }
  }catch(err){console.error(err);setStat('Could not load the model: '+(err.message||err)+'. Check the console (F12).',true)}
  HUM.loading=false;
}
/* ---- Anny: slider state -> engine input, engine output -> a rigged scene shaped like a glTF import ---- */
function annyInput(){
  const A=ANNY,ph={...A.DEF},loc={};
  for(const k of A.PH)if(k in hm)ph[k]=hm[k];
  for(const k of A.CK)loc[k]=hm[k]||0;
  for(const e of A.SEC){const v=!HEADG.test(e.group)&&hx[e.label];if(v)for(const key of e.keys)loc[key]=v}
  return {ph,loc,bust:hm.bust,waist:hm.waist,cm:0,mode:hm.mode|0,ageYears:clamp(hm.age,18,90)};
}
function annyScene(A,B){
  const root=new THREE.Group(),J=B.joints,bones=A.labels.map((n,i)=>{const b=new THREE.Bone();b.name=n;return b});
  bones.forEach((b,i)=>{const p=A.parents[i];if(p>=0){b.position.set(J[i*3]-J[p*3],J[i*3+1]-J[p*3+1],J[i*3+2]-J[p*3+2]);bones[p].add(b)}else{b.position.set(J[i*3],J[i*3+1],J[i*3+2]);root.add(b)}});
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.BufferAttribute(Float32Array.from(B.position),3));
  g.setAttribute('skinIndex',new THREE.BufferAttribute(Uint16Array.from(A.skinIndex),4));
  g.setAttribute('skinWeight',new THREE.BufferAttribute(A.skinWeight,4));
  g.setIndex(new THREE.BufferAttribute(A.index,1));
  const ibm=bones.map((b,i)=>new THREE.Matrix4().makeTranslation(-J[i*3],-J[i*3+1],-J[i*3+2]));
  const m=new THREE.SkinnedMesh(g,mats.skin);m.name='anny_body';root.add(m);root.updateMatrixWorld(true);m.bind(new THREE.Skeleton(bones,ibm),new THREE.Matrix4());
  return {scene:root};
}
// a new build: new skeleton proportions (mode change, or first load). Slider moves within a mode only re-shape (see buildRest).
function annySetup(B,inp){
  const r=rootState();
  HUM.A={mode:inp.mode,B,J0:B.joints,key:JSON.stringify(inp),rad:null};
  setupHuman(annyScene(ANNY,B));setRoot(r);applyAll();
}
// Bodies are built in the background (worker). One request at a time; when it lands, the latest slider state is compared again,
// so a fast drag never queues up stale builds.
function annyRequest(){
  const A0=HUM.A;if(!A0||A0.busy)return;
  const inp=annyInput(),key=JSON.stringify(inp);if(key===A0.key)return;
  A0.busy=true;
  ANNY.build(inp).then(B=>{
    A0.busy=false;if(HUM.A!==A0)return;   // a different model was loaded meanwhile
    if(inp.mode!==A0.mode){annySetup(B,inp);if(opts.mode==='human')frame();return}
    A0.B=B;A0.key=key;A0.rad=null;applyAll();
  },err=>{A0.busy=false;console.error(err);setStat('Could not build the body: '+(err.message||err),true)});
}
function applyMorphs(){
  if(!HUM.ready)return;
  if(HUM.A&&ANNY)annyRequest();
  buildRest();
}
function mkPart(sm,mapB,qs){
  const g=sm.geometry,pa=g.attributes.position,n=pa.count,PT={n,sm};
  if(!g.index)throw new Error('mesh has no index buffer');
  PT.base=new Float32Array(n*3);for(let i=0;i<n;i++){PT.base[i*3]=pa.getX(i);PT.base[i*3+1]=pa.getY(i);PT.base[i*3+2]=pa.getZ(i)}
  PT.acc=new Float32Array(n*3);PT.rest=new Float32Array(n*3);PT.out=new Float32Array(n*3);PT.nrm=new Float32Array(n*3);PT.col=new Float32Array(n*3);
  PT.bind=sm.bindMatrix.clone();PT.bh=new Float32Array(n*3);
  const e=PT.bind.elements,b=PT.base,h=PT.bh;
  for(let i=0;i<n;i++){const x=b[i*3],y=b[i*3+1],z=b[i*3+2];
    h[i*3]=e[0]*x+e[4]*y+e[8]*z+e[12];h[i*3+1]=e[1]*x+e[5]*y+e[9]*z+e[13];h[i*3+2]=e[2]*x+e[6]*y+e[10]*z+e[14]}
  const si=g.attributes.skinIndex,sw=g.attributes.skinWeight,sb=sm.skeleton.bones;
  PT.idx=new Uint16Array(n*4);PT.wt=new Float32Array(n*4);
  for(let i=0;i<n;i++){
    let t=0;for(let q=0;q<4;q++)t+=sw.getComponent(i,q);
    for(let q=0;q<4;q++){const w=sw.getComponent(i,q);PT.idx[i*4+q]=mapB(sb[si.getComponent(i,q)])??0;PT.wt[i*4+q]=t>0?w/t:(q?0:1)}
  }
  PT.index=new g.index.array.constructor(g.index.array);
  PT.dict=sm.morphTargetDictionary||{};PT.mtA=g.morphAttributes.position||[];PT.rel=!!g.morphTargetsRelative;PT.mc={};
  // weld duplicate vertices (UV seams) so smoothing and normals do not crack along seams
  const mp=new Map(),canon=new Uint32Array(n),first=[];
  for(let i=0;i<n;i++){
    const k=Math.round(h[i*3]*qs)+','+Math.round(h[i*3+1]*qs)+','+Math.round(h[i*3+2]*qs);
    let c=mp.get(k);if(c===undefined){c=first.length;mp.set(k,c);first.push(i)}canon[i]=c;
  }
  const nc=first.length,sets=Array.from({length:nc},()=>new Set()),ix=PT.index;
  for(let t=0;t<ix.length;t+=3){
    const a=canon[ix[t]],b2=canon[ix[t+1]],c2=canon[ix[t+2]];
    sets[a].add(b2);sets[a].add(c2);sets[b2].add(a);sets[b2].add(c2);sets[c2].add(a);sets[c2].add(b2);
  }
  const st=new Uint32Array(nc+1);for(let c=0;c<nc;c++)st[c+1]=st[c]+sets[c].size;
  const adj=new Uint32Array(st[nc]);for(let c=0;c<nc;c++){let k=st[c];for(const v of sets[c])adj[k++]=v}
  Object.assign(PT,{canon,first:Uint32Array.from(first),nc,st,adj,C:new Float32Array(nc*3),tmp:new Float32Array(nc*3),fac:new Float32Array(nc),
    all:Uint32Array.from({length:nc},(_,i)=>i),rm:new Float32Array(nc)});
  for(let c=0;c<nc;c++){const v=PT.first[c];let mx=0;for(let q=0;q<4;q++)mx=Math.max(mx,PT.wt[v*4+q]);PT.rm[c]=sstep(.03,.5,1-mx)}   // how blended a vertex is between bones
  return PT;
}
function outMesh(PT,mat){
  const g=new THREE.BufferGeometry(),DU=THREE.DynamicDrawUsage;
  g.setAttribute('position',new THREE.BufferAttribute(PT.out,3).setUsage(DU));
  g.setAttribute('normal',new THREE.BufferAttribute(PT.nrm,3).setUsage(DU));
  g.setAttribute('color',new THREE.BufferAttribute(PT.col,3));
  g.setAttribute('skinIndex',new THREE.BufferAttribute(PT.idx,4));   // only used for click-picking
  g.setAttribute('skinWeight',new THREE.BufferAttribute(PT.wt,4));
  g.setIndex(new THREE.BufferAttribute(PT.index,1));
  g.boundingSphere=new THREE.Sphere(new V3(),1e5);
  const m=new THREE.Mesh(g,mat);m.frustumCulled=false;m.castShadow=true;m.receiveShadow=true;m.userData.PT=PT;PT.mesh=m;hum.add(m);
  return m;
}
function restPart(PT){
  const a=PT.base;
  const e=PT.bind.elements,r=PT.rest;
  for(let i=0;i<PT.n;i++){const x=a[i*3],y=a[i*3+1],z=a[i*3+2];
    r[i*3]=e[0]*x+e[4]*y+e[8]*z+e[12];r[i*3+1]=e[1]*x+e[5]*y+e[9]*z+e[13];r[i*3+2]=e[2]*x+e[6]*y+e[10]*z+e[14]}
}
/* Taubin smoothing on welded vertices (shrink-free). list = canonical ids to move; others act as anchors. */
function smoothC(PT,C,list,mask,iters,lam,mu){
  const st=PT.st,adj=PT.adj,T=PT.tmp;
  for(let it=0;it<iters*2;it++){
    const f=it%2?mu:lam;
    for(let li=0;li<list.length;li++){
      const c=list[li],s0=st[c],s1=st[c+1],c3=c*3;
      if(s1===s0){T[c3]=C[c3];T[c3+1]=C[c3+1];T[c3+2]=C[c3+2];continue}
      let x=0,y=0,z=0;for(let k=s0;k<s1;k++){const q=adj[k]*3;x+=C[q];y+=C[q+1];z+=C[q+2]}
      const m=s1-s0,w=f*mask[c];
      T[c3]=C[c3]+w*(x/m-C[c3]);T[c3+1]=C[c3+1]+w*(y/m-C[c3+1]);T[c3+2]=C[c3+2]+w*(z/m-C[c3+2]);
    }
    for(let li=0;li<list.length;li++){const c3=list[li]*3;C[c3]=T[c3];C[c3+1]=T[c3+1];C[c3+2]=T[c3+2]}
  }
}
function relaxPart(PT,s){
  if(s<.01)return;
  const o=PT.out,C=PT.C,f=PT.fac;
  for(let c=0;c<PT.nc;c++){const i=PT.first[c]*3,c3=c*3;C[c3]=o[i];C[c3+1]=o[i+1];C[c3+2]=o[i+2];f[c]=s*(.2+.8*PT.rm[c])}
  smoothC(PT,C,PT.all,f,2,.5,-.53);
  for(let v=0;v<PT.n;v++){const c3=PT.canon[v]*3;o[v*3]=C[c3];o[v*3+1]=C[c3+1];o[v*3+2]=C[c3+2]}
}
function calcNormals(PT){
  const o=PT.out,ix=PT.index,cv=PT.canon,A=PT.tmp,N=PT.nrm;A.fill(0);
  for(let t=0;t<ix.length;t+=3){
    const v0=ix[t],v1=ix[t+1],v2=ix[t+2],i0=v0*3,i1=v1*3,i2=v2*3;
    const ax=o[i1]-o[i0],ay=o[i1+1]-o[i0+1],az=o[i1+2]-o[i0+2],bx=o[i2]-o[i0],by=o[i2+1]-o[i0+1],bz=o[i2+2]-o[i0+2];
    const nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx;
    let c=cv[v0]*3;A[c]+=nx;A[c+1]+=ny;A[c+2]+=nz;
    c=cv[v1]*3;A[c]+=nx;A[c+1]+=ny;A[c+2]+=nz;
    c=cv[v2]*3;A[c]+=nx;A[c+1]+=ny;A[c+2]+=nz;
  }
  for(let v=0;v<PT.n;v++){const c=cv[v]*3,l=Math.hypot(A[c],A[c+1],A[c+2])||1;N[v*3]=A[c]/l;N[v*3+1]=A[c+1]/l;N[v*3+2]=A[c+2]/l}
}

/* ---- morph -> new rest shape, joints follow the morph, face smoothed ---- */
function buildRest(){
  const bp=HUM.bodyP;if(!bp)return;
  if(HUM.A)return annyRest(bp);
  for(const PT of HUM.parts)restPart(PT);
  const B=HUM.B,Wn=HUM.Wn,Bi=HUM.Bi,r=bp.rest,bh=bp.bh;
  B.forEach((b,i)=>{
    const sl=HUM.bsel[i];let x=0,y=0,z=0;
    for(let k=0;k<sl.length;k++){const v=sl[k]*3;x+=r[v]-bh[v];y+=r[v+1]-bh[v+1];z+=r[v+2]-bh[v+2]}
    const k=1/sl.length;if(HUM.bsym[i])x=0;
    Wn[i].copy(HUM.W0[i]);const e=Wn[i].elements;e[12]+=x*k;e[13]+=y*k;e[14]+=z*k;
    Bi[i].copy(Wn[i]).invert();
  });
  B.forEach((b,i)=>{const pi=HUM.hb.get(b.parent),inv=pi!==undefined?Bi[pi]:HUM.pinv[i];b.position.setFromMatrixPosition(Wn[i]).applyMatrix4(inv)});
  let mn=1e9,mx=-1e9,hmn=1e9;
  for(let i=0;i<bp.n;i++){const y=r[i*3+1];if(y<mn)mn=y;if(y>mx)mx=y;if(bp.hmask[bp.canon[i]]>.5&&y<hmn)hmn=y}
  const sc=hum.scale.x;HUM.height=(mx-mn)*sc;HUM.headH=Math.max(.05,(mx-hmn)*sc);
  HUM.dirtySkin=true;HUM.eggDirty=true;
}
// Anny: the engine gives the new surface and joints directly; bones only move (they stay unrotated in rest, like the file it mimics)
function annyRest(bp){
  const A=HUM.A,B=A.B,J=B.joints,J0=A.J0,ix=A.ix||(A.ix=HUM.B.map(b=>ANNY.labels.indexOf(b.name))),Wn=HUM.Wn,Bi=HUM.Bi;
  bp.rest.set(B.position);
  HUM.B.forEach((b,i)=>{const j=ix[i]*3;Wn[i].copy(HUM.W0[i]);const e=Wn[i].elements;e[12]+=J[j]-J0[j];e[13]+=J[j+1]-J0[j+1];e[14]+=J[j+2]-J0[j+2];Bi[i].copy(Wn[i]).invert()});
  HUM.B.forEach((b,i)=>{const pi=HUM.hb.get(b.parent),inv=pi!==undefined?Bi[pi]:HUM.pinv[i];b.position.setFromMatrixPosition(Wn[i]).applyMatrix4(inv)});
  const sc=hum.scale.x;HUM.height=B.height*sc;HUM.headH=B.height/B.heads*sc;
  A.rad=null;   // pose-guard sizes: measured when the guard next needs them
  HUM.dirtySkin=true;HUM.eggDirty=true;
}
/* Pose-guard sizes for the Anny body: measured from the real mesh, so each heads-tall build (and every slider) gets its own limb and head thickness.
   Per segment: mean distance of the vertices it owns (dominant bone) to the segment's axis, times a fixed factor that was calibrated once so the
   default realistic body matches the old fixed radii (fractions of height). */
const RAD_K={torso:1,U:.91,F:1.06,Hn:1.27,T:.81,S:1.03,head:1.02};
const RAD_OWN={torso:/^(pelvis|spine_0)/,U:/^upperarm_/,F:/^lowerarm_/,Hn:/^hand_/,T:/^thigh_/,S:/^calf_/};
function annyRadii(A){
  const B=A.B,J=B.joints,P=B.position,lab=ANNY.labels,at=n=>{const i=lab.indexOf(n)*3;return [J[i],J[i+1],J[i+2]]};
  const own=new Int8Array(P.length/3).fill(-1),names=Object.keys(RAD_OWN).concat('head'),sk=ANNY.skinIndex,sw=ANNY.skinWeight;
  const kind=lab.map(n=>/^head$/.test(n)?6:Math.max(-1,Object.values(RAD_OWN).findIndex(re=>re.test(n))));
  for(let v=0;v<own.length;v++){let bi=0,bw=-1;for(let q=0;q<4;q++)if(sw[v*4+q]>bw){bw=sw[v*4+q];bi=sk[v*4+q]}if(bw>.6)own[v]=kind[bi]}
  const seg={torso:[[at('pelvis'),at('neck_01')]],U:[],F:[],Hn:[],T:[],S:[]};
  for(const S of ['l','r']){seg.U.push([at('upperarm_'+S),at('lowerarm_'+S)]);seg.F.push([at('lowerarm_'+S),at('hand_'+S)]);
    const w=at('hand_'+S),e=at('lowerarm_'+S),d=[w[0]-e[0],w[1]-e[1],w[2]-e[2]],l=Math.hypot(...d)||1,t=.055*HUM.height/hum.scale.x/l;seg.Hn.push([w,[w[0]+d[0]*t,w[1]+d[1]*t,w[2]+d[2]*t]]);
    seg.T.push([at('thigh_'+S),at('calf_'+S)]);seg.S.push([at('calf_'+S),at('foot_'+S)])}
  const hj=at('head'),hh=B.height/B.heads,hc=[hj[0],hj[1]+.35*hh,hj[2]],sum=new Float64Array(7),cnt=new Float64Array(7);
  for(let v=0;v<own.length;v++){const k=own[v];if(k<0)continue;const x=P[v*3],y=P[v*3+1],z=P[v*3+2];let d;
    if(k===6)d=Math.hypot(x-hc[0],y-hc[1],z-hc[2]);
    else{d=1e9;for(const [a,b] of seg[names[k]]){const ab=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],l2=ab[0]**2+ab[1]**2+ab[2]**2||1,t=clamp(((x-a[0])*ab[0]+(y-a[1])*ab[1]+(z-a[2])*ab[2])/l2,0,1);d=Math.min(d,Math.hypot(x-a[0]-t*ab[0],y-a[1]-t*ab[1],z-a[2]-t*ab[2]))}}
    sum[k]+=d;cnt[k]++}
  const r={};names.forEach((n,k)=>r[n]=(cnt[k]?sum[k]/cnt[k]:0)*(RAD_K[n]||1));
  return r;
}
function skinNow(){
  if(!HUM.ready||!HUM.dirtySkin)return;
  HUM.dirtySkin=false;
  const Hi=new THREE.Matrix4().copy(hum.matrixWorld).invert(),T=new THREE.Matrix4();
  const nb=HUM.B.length,M=HUM.ME&&HUM.ME.length===nb*16?HUM.ME:(HUM.ME=new Float64Array(nb*16));   // flat bone matrices: no per-vertex array hops
  for(let i=0;i<nb;i++)M.set(T.multiplyMatrices(Hi,HUM.B[i].matrixWorld).multiply(HUM.Bi[i]).elements,i*16);
  for(const PT of HUM.parts){
    const r=PT.rest,o=PT.out,ix=PT.idx,wt=PT.wt;
    for(let v=0,n=PT.n;v<n;v++){
      const x=r[v*3],y=r[v*3+1],z=r[v*3+2];let X=0,Y=0,Z=0;
      for(let q=0;q<4;q++){
        const w=wt[v*4+q];if(w===0)continue;const e=ix[v*4+q]*16;
        X+=w*(M[e]*x+M[e+4]*y+M[e+8]*z+M[e+12]);Y+=w*(M[e+1]*x+M[e+5]*y+M[e+9]*z+M[e+13]);Z+=w*(M[e+2]*x+M[e+6]*y+M[e+10]*z+M[e+14]);
      }
      o[v*3]=X;o[v*3+1]=Y;o[v*3+2]=Z;
    }
    if(PT===HUM.bodyP)relaxPart(PT,opts.relax??.4);
    calcNormals(PT);
    const g=PT.mesh.geometry;g.attributes.position.needsUpdate=true;g.attributes.normal.needsUpdate=true;
  }
}

/* ---- setup after loading the files ---- */
function setupHuman(g1){
  hum.clear();
  Object.assign(HUM,{ready:false,rigOK:false,drv:[],map:{},parts:[],body:null,bodyP:null,egg:null,dirtySkin:true});
  figure.position.set(0,0,0);figure.rotation.set(0,0,0);hum.rotation.set(0,0,0);hum.scale.setScalar(1);
  const root=g1.scene,skinned=[];root.traverse(o=>{if(o.isSkinnedMesh)skinned.push(o)});
  if(!skinned.length)throw new Error('no skinned mesh found in the file');
  skinned.sort((a,b)=>b.geometry.attributes.position.count-a.geometry.attributes.position.count);
  const bm=skinned[0];
  root.traverse(o=>{if(o.isMesh)o.visible=false});   // originals (eyes, brows, hair, teeth...) stay hidden; we draw our own skinned copies
  hum.add(root);figure.updateMatrixWorld(true);   // whole chain: the figure may still carry the previous body's floor offset

  const boneList=[],all=new Map();root.traverse(o=>{if(o.isBone){boneList.push(o);all.set(nm(o),o)}});
  const hbIdx=new Map(boneList.map((b,i)=>[b,i]));
  HUM.B=boneList;HUM.hb=hbIdx;
  HUM.W0=boneList.map(b=>b.matrixWorld.clone());
  HUM.Wn=HUM.W0.map(m=>m.clone());HUM.Bi=HUM.W0.map(m=>m.clone().invert());
  HUM.pinv=boneList.map(b=>hbIdx.has(b.parent)?null:b.parent.matrixWorld.clone().invert());

  bm.geometry.computeBoundingBox();
  const bb=bm.geometry.boundingBox.clone().applyMatrix4(bm.bindMatrix),modelH=bb.max.y-bb.min.y;
  hum.scale.setScalar(HUM.A?1:1.75/modelH);   // Anny is in real metres; a user's file is brought to human size first
  figure.updateMatrixWorld(true);

  const prof=Object.values(RIGS).find(r=>r.test.every(t=>all.has(t)));
  let map={},ok=false,missing=[];
  if(prof){
    map=buildMap(prof,false,all);
    const ft=map.ankleL[0]&&map.ankleL[0].bone,toe=ft&&ft.children.find(c=>c.isBone);
    if(toe){const a=ft.getWorldPosition(new V3()),b=toe.getWorldPosition(new V3());if(b.z<a.z-1e-4){hum.rotation.y=Math.PI;figure.updateMatrixWorld(true)}}
    const cl=map.clavL[0]&&map.clavL[0].bone,cr=map.clavR[0]&&map.clavR[0].bone;
    if(cl&&cr&&cl.getWorldPosition(new V3()).x<cr.getWorldPosition(new V3()).x)map=buildMap(prof,true,all);
    missing=Object.keys(JD).filter(k=>!map[k]||!map[k].length);ok=!missing.length;
  }
  HUM.map=map;

  // parts
  const qs=1e4*1.75/modelH;
  const bp=HUM.bodyP=mkPart(bm,b=>hbIdx.get(b),qs);HUM.parts.push(bp);
  HUM.body=outMesh(bp,mats.skin);
  const headBone=ok?map.head[0].bone:all.get('head');
  const isHead=boneList.map(b=>{for(let o=b;o;o=o.parent)if(o===headBone)return true;return false});
  bp.hmask=new Float32Array(bp.nc);const hl=[];
  for(let c=0;c<bp.nc;c++){const v=bp.first[c];let hw=0;for(let q=0;q<4;q++)if(isHead[bp.idx[v*4+q]])hw+=bp.wt[v*4+q];bp.hmask[c]=sstep(.5,.95,hw);if(bp.hmask[c]>.01)hl.push(c)}
  bp.hlist=Uint32Array.from(hl);
  // which vertices define where each joint sits after a morph (nearest surface points)
  const K=36,n=bp.n,bhp=bp.bh;
  HUM.bsel=boneList.map((b,i)=>{
    const e=HUM.W0[i].elements,px=e[12],py=e[13],pz=e[14],bi=new Uint32Array(K),bd=new Float32Array(K).fill(Infinity);
    for(let v=0;v<n;v++){
      const dx=bhp[v*3]-px,dy=bhp[v*3+1]-py,dz=bhp[v*3+2]-pz,d=dx*dx+dy*dy+dz*dz;
      if(d<bd[K-1]){let j=K-1;while(j>0&&bd[j-1]>d){bd[j]=bd[j-1];bi[j]=bi[j-1];j--}bd[j]=d;bi[j]=v}
    }
    return bi;
  });
  HUM.bsym=HUM.W0.map(m=>Math.abs(m.elements[12])<.012*modelH);
  if(headBone){const w=headBone.getWorldPosition(new V3());w.y+=.11;HUM.headTip=headBone.worldToLocal(w)}

  // rig drivers (same pose system as the mannequin)
  const jb=new Map();
  if(ok){
    const Wq=new Map();boneList.forEach(b=>Wq.set(b,b.getWorldQuaternion(new Q())));
    const P=b=>b.getWorldPosition(new V3());
    const dirOf=b=>{
      const kids=b.children.filter(c=>c.isBone);if(!kids.length)return null;
      const mid=kids.find(k=>/^(middle|finger3)/.test(nm(k))),p=P(b);let d;
      if(mid)d=P(mid).sub(p);else{d=new V3();kids.forEach(k=>d.add(P(k)));d.divideScalar(kids.length).sub(p)}
      return d.lengthSq()>1e-14?d.normalize():null;
    };
    const hang=new Map(),DOWN=new V3(0,-1,0);
    for(const S of ['L','R']){
      for(const k of ['shoulder','elbow','wrist','hip','knee']){const b=map[k+S][0].bone,d=dirOf(b);if(d)hang.set(b,new Q().setFromUnitVectors(d,DOWN))}
      hang.set(map['ankle'+S][0].bone,new Q());
    }
    const Hm=new Map(),ID=new Q();
    const H=b=>{if(Hm.has(b))return Hm.get(b);const q=hang.has(b)?hang.get(b):(b.parent&&b.parent.isBone?H(b.parent):ID);Hm.set(b,q);return q};
    const ref=b=>new Q().copy(H(b)).multiply(Wq.get(b));
    const refP=b=>b.parent?(b.parent.isBone?ref(b.parent):b.parent.getWorldQuaternion(new Q())):new Q();
    const add=(bone,get)=>HUM.drv.push({bone,rpInv:refP(bone).invert(),ref:ref(bone),get});
    for(const k in map){if(k==='swap')continue;for(const {bone,share} of map[k]){const jk=k,sh=share;add(bone,sh>.999?()=>dq[jk]:()=>tq.slerpQuaternions(IDQ,dq[jk],sh))}}
    for(const d of HUM.drv)d.bone.quaternion.copy(d.rpInv).multiply(d.ref);
    figure.updateMatrixWorld(true);
    const sx=S=>{const l=S.toLowerCase();return map.swap?(l==='l'?'r':'l'):l};
    const FN=['thumb','index','middle','ring','pinky'],ANG={thumb:[20,40,45],index:[75,85,60],middle:[75,85,60],ring:[75,85,60],pinky:[75,85,60]};
    for(const S of ['L','R']){
      const fb=(f,i)=>all.get(prof.finger(f,i,sx(S)));
      const i1=fb('index',1),p1=fb('pinky',1),m1=fb('middle',1),m2=fb('middle',2);
      if(!(i1&&p1&&m1&&m2))continue;
      const lat=P(i1).sub(P(p1)).normalize(),dm=P(m2).sub(P(m1)).normalize();
      const nP=new V3().crossVectors(dm,lat).multiplyScalar(S==='L'?1:-1).normalize();
      for(const f of FN){
        const b1=fb(f,1),b2=fb(f,2);if(!b1||!b2)continue;
        const df=P(b2).sub(P(b1)).normalize(),ax=new V3().crossVectors(df,nP);
        if(ax.lengthSq()<1e-6)continue;ax.normalize();
        const tax=f==='thumb'?new V3().crossVectors(df,lat.clone().negate()).normalize():null;
        for(let i=1;i<=3;i++){
          const b=fb(f,i);if(!b)continue;
          const ang=ANG[f][i-1],tk=(f==='thumb'&&i<3)?(i===1?45:20):0,q=new Q(),q2=new Q(),side=S;
          add(b,()=>{const p=EP['wrist'+side];q.setFromAxisAngle(ax,p.curl/100*ang*DEG);if(tk){q2.setFromAxisAngle(tax,p.thumb/100*tk*DEG);q.premultiply(q2)}return q});
        }
      }
    }
    for(const k in map){if(k==='swap')continue;for(const {bone} of map[k])jb.set(bone,k)}
    HUM.rigOK=true;
  }
  HUM.jointOfBone=boneList.map(b=>{for(let o=b;o;o=o.parent){const j=jb.get(o);if(j)return j}return 'pelvis'});

  console.log('[FORM] rig:',prof?prof.name:'UNRECOGNISED','| missing joints:',missing,'| bones:',boneList.map(b=>b.name));
  HUM.ready=true;
  if(HUM.A)applyMorphs();
  else{buildRest();hum.scale.setScalar(1.65/HUM.height);buildRest()}   // a user's file: shown at 1.65 m, calibration is up to them
  const modeName=Object.keys(HMODES).find(k=>HMODES[k]===(hm.mode|0));
  setStat(!ok?`Model loaded, but its skeleton was not recognised${missing.length?' (missing: '+missing.join(', ')+')':''}, so posing is disabled. See the console (F12).`
    :HUM.A?`Ready · Anny · ${modeName} · ${bp.n} vertices`:`Ready · your file · ${prof.name} · ${bp.n} vertices. The body sliders only shape the built-in model.`,!ok);
  updateHumanUI();renderMorphList();
  refreshMats();applyAll();
  if(opts.mode==='human')frame();
}

/* ===================================================================== SELECTION / PICKING */
let sel='head';
function paintHuman(){
  const PT=HUM.bodyP;if(!PT)return;
  const c=PT.col,base=mats.colBase,hl=mats.sel.color,jb=HUM.jointOfBone,on=opts.highlight&&HUM.rigOK;
  for(let v=0;v<PT.n;v++){
    let h=0;
    if(on)for(let q=0;q<4;q++){const w=PT.wt[v*4+q];if(w&&jb[PT.idx[v*4+q]]===sel)h+=w}
    h=Math.min(1,h);
    c[v*3]=lerp(base.r,hl.r,h);c[v*3+1]=lerp(base.g,hl.g,h);c[v*3+2]=lerp(base.b,hl.b,h);
  }
  HUM.body.geometry.attributes.color.needsUpdate=true;
}
function refreshMats(){
  for(const {m} of parts)m.material=(opts.highlight&&m.userData.joint===sel)?mats.sel:mats[m.userData.kind];
  if(HUM.body){HUM.body.material=mats.skin;paintHuman()}
}
const ray=new THREE.Raycaster(),ndc=new THREE.Vector2();
const setRay=e=>{const r=dom.getBoundingClientRect();ndc.set((e.clientX-r.left)/r.width*2-1,-((e.clientY-r.top)/r.height*2-1));ray.setFromCamera(ndc,camera)};
const rigReady=()=>opts.mode==='man'||(HUM.ready&&HUM.rigOK);

/* ===================================================================== IK (drag handles) */
const jpos=k=>opts.mode==='man'?nodes[k].getWorldPosition(new V3()):HUM.map[k][0].bone.getWorldPosition(new V3());
function effHead(){
  if(opts.mode==='man')return nodes.head.localToWorld(new V3(0,.07*D.hk,0));
  // headTip is only a direction in the head bone's frame; its length follows the live head size,
  // because hum.scale changes after setup and whenever the height slider moves
  const bone=HUM.map.head[0].bone,o=bone.getWorldPosition(new V3());
  return bone.localToWorld(HUM.headTip.clone()).sub(o).normalize().multiplyScalar(.5*HUM.headH).add(o);
}
const IKD={};
const defIK=(id,joint,eff,chain)=>{IKD[id]={id,joint,eff,chain}};
defIK('head','head',effHead,[['head'],['neck'],['chest'],['lumbar']]);
defIK('chest','chest',()=>jpos('neck'),[['chest'],['lumbar']]);
for(const S of ['L','R']){
  defIK('shoulder'+S,'shoulder'+S,()=>jpos('shoulder'+S),[['clav'+S]]);
  defIK('elbow'+S,'elbow'+S,()=>jpos('elbow'+S),[['clav'+S],['shoulder'+S]]);
  defIK('wrist'+S,'wrist'+S,()=>jpos('wrist'+S),[['clav'+S],['shoulder'+S],['elbow'+S,['bend']]]);
  defIK('knee'+S,'knee'+S,()=>jpos('knee'+S),[['hip'+S]]);
  defIK('ankle'+S,'ankle'+S,()=>jpos('ankle'+S),[['hip'+S],['knee'+S,['bend']]]);
}
const IKW={shrug:.3,reach:.3,twist:.2,turn:.5,tilt:.8};
function ikSolve(def,target){
  const vars=[];
  for(const [j,keys] of def.chain)for(const d of JD[j].dof){
    if(d.axis==='custom'||(keys&&!keys.includes(d.key)))continue;
    vars.push({j,d,w:IKW[d.key]??1});
  }
  const S=Math.max(.3,curHeight()/1.7),lam=.09*S,h=2*DEG;
  for(let it=0;it<8;it++){
    applyPose();
    const p=def.eff(),e=target.clone().sub(p);
    if(e.length()<.0015*S)break;
    if(e.length()>.25*S)e.setLength(.25*S);
    const J=vars.map(v=>{
      const o=pose[v.j][v.d.key],dir=(o+h/DEG>v.d.max)?-1:1;
      pose[v.j][v.d.key]=o+dir*h/DEG;applyPose();
      const q=def.eff().sub(p).multiplyScalar(dir/h);
      pose[v.j][v.d.key]=o;return q;
    });
    const frozen=new Set();let dth=[];
    for(let pass=0;pass<2;pass++){
      let m00=lam*lam,m11=m00,m22=m00,m01=0,m02=0,m12=0;
      vars.forEach((v,i)=>{if(frozen.has(i))return;const w2=v.w*v.w,c=J[i];
        m00+=w2*c.x*c.x;m01+=w2*c.x*c.y;m02+=w2*c.x*c.z;m11+=w2*c.y*c.y;m12+=w2*c.y*c.z;m22+=w2*c.z*c.z});
      const M=new THREE.Matrix3().set(m00,m01,m02,m01,m11,m12,m02,m12,m22).invert();
      const y=e.clone().applyMatrix3(M);
      dth=vars.map((v,i)=>frozen.has(i)?0:v.w*v.w*J[i].dot(y));
      let sat=false;
      vars.forEach((v,i)=>{if(frozen.has(i))return;const t=pose[v.j][v.d.key]+dth[i]/DEG;if(t>v.d.max||t<v.d.min){frozen.add(i);sat=true}});
      if(!sat)break;
    }
    vars.forEach((v,i)=>{const o=pose[v.j][v.d.key];pose[v.j][v.d.key]=clamp(o+clamp(dth[i]/DEG,-12,12),v.d.min,v.d.max)});
  }
  applyPose();
  if(opts.mirror)for(const [j] of def.chain){const o=partner(j);if(o)Object.assign(pose[o],pose[j])}
}

const hGeo=new THREE.SphereGeometry(1,16,12);
const hMat=c=>new THREE.MeshBasicMaterial({color:c,depthTest:false,transparent:true,opacity:.88});
const hMats={idle:hMat(0xf0e6d8),sel:hMat(0xe2a46c),hot:hMat(0xffffff)};
const handles=Object.values(IKD).map(def=>{
  const m=new THREE.Mesh(hGeo,hMats.idle);m.renderOrder=20;m.userData={id:def.id,joint:def.joint};scene.add(m);return m;
});
let drag=null,shotting=false;
function updateHandles(){
  const show=opts.handles&&rigReady()&&!shotting;
  for(const m of handles){
    m.visible=show;if(!show)continue;
    const def=IKD[m.userData.id];
    m.position.copy(def.eff());
    m.scale.setScalar(camera.position.distanceTo(m.position)*.011*(def.id==='head'?1.3:1));
    m.material=(drag&&drag.def===def)?hMats.hot:(m.userData.joint===sel?hMats.sel:hMats.idle);
  }
}
const pickHandle=e=>{setRay(e);return ray.intersectObjects(handles.filter(h=>h.visible),false)[0]};
dom.addEventListener('pointerdown',e=>{
  if(e.button!==0||!opts.handles||!rigReady())return;
  const hit=pickHandle(e);if(!hit)return;
  e.stopImmediatePropagation();e.preventDefault();
  controls.enabled=false;dom.setPointerCapture(e.pointerId);
  const def=IKD[hit.object.userData.id];
  select(def.joint);applyPose();
  const p=def.eff(),plane=new THREE.Plane().setFromNormalAndCoplanarPoint(camera.getWorldDirection(new V3()).negate(),p),hp=new V3();
  ray.ray.intersectPlane(plane,hp);
  drag={def,plane,off:p.clone().sub(hp),pid:e.pointerId};
  dom.style.cursor='grabbing';
},true);
dom.addEventListener('pointermove',e=>{
  if(drag){
    setRay(e);const hp=new V3();
    if(ray.ray.intersectPlane(drag.plane,hp)){ikSolve(drag.def,hp.add(drag.off));syncJointSliders();queueSave()}
    return;
  }
  if(e.buttons===0&&opts.handles&&rigReady())dom.style.cursor=pickHandle(e)?'grab':'';
});
function endDrag(e){
  if(!drag)return;
  try{dom.releasePointerCapture(drag.pid)}catch(_){}
  drag=null;controls.enabled=true;dom.style.cursor='';
  settle();save();commit();
}
dom.addEventListener('pointerup',endDrag);
dom.addEventListener('pointercancel',endDrag);

// click a body part to select its joint
let downPt=null;
dom.addEventListener('pointerdown',e=>{downPt=(e.button===0&&!drag)?{x:e.clientX,y:e.clientY}:null});
dom.addEventListener('pointerup',e=>{
  if(!downPt||drag||Math.hypot(e.clientX-downPt.x,e.clientY-downPt.y)>4){downPt=null;return}
  downPt=null;setRay(e);
  const cand=opts.mode==='man'?pickables.filter(m=>m.visible):(HUM.ready?[HUM.body,HUM.egg].filter(Boolean):[]);
  const hit=ray.intersectObjects(cand,false)[0];if(!hit)return;
  if(hit.object.userData.joint)select(hit.object.userData.joint);
  else if(HUM.rigOK){
    const g=hit.object.geometry,vi=hit.face.a,si=g.attributes.skinIndex.array,sw=g.attributes.skinWeight.array;
    let bq=0,bw=-1;for(let q=0;q<4;q++)if(sw[vi*4+q]>bw){bw=sw[vi*4+q];bq=q}
    select(HUM.jointOfBone[si[vi*4+bq]]||'pelvis');
  }
},true);

/* ===================================================================== UI */
function slider(parent,o){
  const w=document.createElement('div');w.className='row';
  w.innerHTML=`<div class="rl"><span>${o.label}</span><output></output></div><input type="range"><div class="hints"><span>${o.lo??''}</span><span>${o.hi??''}</span></div>`;
  const inp=w.querySelector('input'),out=w.querySelector('output');
  inp.min=o.min;inp.max=o.max;inp.step=o.step??1;inp.value=o.value;
  const show=()=>{const v=+inp.value;out.textContent=o.fmt?o.fmt(v):v.toFixed((o.step??1)<1?2:0)+(o.unit??'')};
  show();
  inp.addEventListener('input',()=>{show();o.onInput(+inp.value)});
  inp.addEventListener('change',()=>o.onChange&&o.onChange());
  inp.addEventListener('dblclick',()=>{inp.value=o.def;show();o.onInput(o.def);o.onChange&&o.onChange()});
  parent.appendChild(w);
  return {set(v){inp.value=v;show()},row:w};
}
function chips(box,obj,fn){for(const name of Object.keys(obj)){const b=document.createElement('button');b.textContent=name;b.onclick=()=>fn(name);box.appendChild(b)}}

document.querySelectorAll('.tabs button').forEach(b=>b.onclick=()=>{
  document.querySelectorAll('.tabs button').forEach(x=>x.classList.toggle('on',x===b));
  document.querySelectorAll('.pane').forEach(p=>p.classList.toggle('on',p.id==='pane-'+b.dataset.tab));
});

// history + persistence
const hist=[];let hi=-1;
const snap=()=>JSON.stringify({body,hm,hx,pose,root:rootState()});
function commit(){const s=snap();if(hist[hi]===s)return;hist.length=hi+1;hist.push(s);if(hist.length>100)hist.shift();hi=hist.length-1}
function restore(i){hi=i;loadState(JSON.parse(hist[i]));syncUI();applyAll();save()}
const undo=()=>{if(hi>0)restore(hi-1)},redo=()=>{if(hi<hist.length-1)restore(hi+1)};

const LS='form-mannequin-v3';let saveT=0;
function save(){try{localStorage.setItem(LS,JSON.stringify({body,hm,hx,pose,opts,root:rootState()}))}catch(e){}}
function queueSave(){clearTimeout(saveT);saveT=setTimeout(save,300)}
/* Saves from before the Anny model have old-style human sliders (sex -1..1, age 0..1, hips, glutes, ...). Convert them to the closest Anny ones. */
function migrateHuman(o,hx0){
  const num=v=>typeof v==='number'&&isFinite(v),g=k=>num(o[k])?o[k]:0,h={},x={};
  h.gender=clamp((g('sex')+1)/2,0,1);h.age=Math.round(25+clamp(g('age'),0,1)*45);
  h.height=clamp(.5+.5*g('height'),0,1);h.weight=clamp(.5+.5*g('weight'),0,1);h.muscle=clamp(.5+.5*g('muscle'),0,1);h.proportions=clamp(.5+.5*g('prop'),0,1);
  h.waist=clamp(g('waist'),-1,1);h.Buttocks=clamp(g('glutes'),-1,1.5);h['Thigh thickness']=clamp(g('thighs'),-1,1.5);h['Thigh backside']=clamp(g('thighB'),-1,1.5);
  h.bust=clamp(g('bust'),-1,1.5);h.firmness=clamp(.5+.5*g('firm'),0,1);
  const put=(label,v)=>{if(Math.abs(v)>1e-3)x[label]=clamp(v,-1,1)};
  put('Shoulder width',g('shoulders'));put('Hip width',.8*g('hips'));put('Calf girth',g('calves'));put('Pregnancy',.4*Math.max(0,g('belly')));
  put('Breast height',g('bustY'));put('Breast spacing',g('bustX'));put('Breast pointiness',g('proj'));
  return {h,x};
}
function loadState(st){
  const b=defaultBody(),h=defaultHm(),p=defaultPose(),x={},num=v=>typeof v==='number'&&isFinite(v);
  if(st&&st.body)for(const k in b){const v=st.body[k];if(num(v))b[k]=clamp(v,BODY_DEFS[k].min,BODY_DEFS[k].max)}
  if(st&&st.hm&&'sex' in st.hm&&!('gender' in st.hm)){const m=migrateHuman(st.hm,st.hx);Object.assign(h,m.h);Object.assign(x,m.x)}   // old kblood-era save
  else{
    if(st&&st.hm)for(const k in h){const v=st.hm[k];if(num(v)&&HDEF[k])h[k]=clamp(v,HDEF[k].min,HDEF[k].max)}
    if(st&&st.hm&&Object.values(HMODES).includes(st.hm.mode))h.mode=st.hm.mode;
    if(st&&st.hx)for(const n in st.hx){const v=st.hx[n];if(num(v)&&v&&/^[A-Z]/.test(n))x[n]=clamp(v,-1,1)}   // Anny's detailed sliders, by label (old morph names are dropped)
  }
  if(st&&st.pose)for(const jk in JD)for(const d of JD[jk].dof){const v=st.pose[jk]&&st.pose[jk][d.key];if(num(v))p[jk][d.key]=clamp(v,d.min,d.max)}
  setRoot(st&&st.root);body=b;hm=h;hx=x;pose=p;
}
function update(){applyPose();settle();queueSave()}

/* ---------- mannequin body UI ---------- */
const bodyUI={},humUI={};
function buildBodyUI(){
  const box=$('#bodySliders');
  for(const [group,list] of BODY){
    const h=document.createElement('h3');h.textContent=group;box.appendChild(h);
    for(const d of list)bodyUI[d.k]=slider(box,{label:d.label,min:d.min,max:d.max,step:.01,value:body[d.k],def:d.def,lo:d.lo,hi:d.hi,
      onInput:v=>{body[d.k]=v;applyAll();queueSave()},onChange:commit});
  }
  chips($('#bodyChips'),BODY_PRESETS,n=>{body=Object.assign(defaultBody(),BODY_PRESETS[n]);syncUI();applyAll();save();commit()});
  $('#resetBody').onclick=()=>{body=defaultBody();syncUI();applyAll();save();commit()};
}

/* ---------- human body UI ---------- */
// slider drags fire faster than a body rebuild (~50 ms): rebuild once per frame, with the latest values
let rbF=0;function rebuildSoon(){if(!rbF)rbF=requestAnimationFrame(()=>{rbF=0;applyAll();queueSave()})}
function buildHumanUI(){
  const box=$('#humSliders');
  for(const [group,keys] of HGROUPS){
    const h=document.createElement('h3');h.textContent=group;box.appendChild(h);
    for(const k of keys){
      const s=HDEF[k];
      humUI[k]=slider(box,{label:s.label,min:s.min,max:s.max,step:s.step??.01,value:hm[k],def:s.def,lo:s.lo,hi:s.hi,
        onInput:v=>{hm[k]=v;rebuildSoon()},onChange:commit});
    }
  }
  chips($('#humModes'),HMODES,n=>{hm.mode=HMODES[n];syncUI();applyAll();if(opts.mode==='human')frame();save();commit()});
  chips($('#humChips'),HPRESETS,n=>{hm=Object.assign(defaultHm(),{mode:hm.mode},HPRESETS[n]);syncUI();applyAll();save();commit()});
  $('#resetHum').onclick=()=>{hm=Object.assign(defaultHm(),{mode:hm.mode});hx={};syncUI();applyAll();save();commit()};
  $('#humReload').onclick=()=>{ANNY&&(HUM.A=null);loadHuman()};
  $('#humFile').onclick=()=>{if(confirm(tr('Load your own rigged .glb? It must use the MakeHuman game-engine or default skeleton. Calibration (size, joints, weights) is entirely up to you, and the body sliders only shape the built-in model.')))$('#humFileIn').click()};
  $('#humFileIn').onchange=e=>{const f=e.target.files[0];if(f)loadHuman({file:f});e.target.value=''};
  $('#mfilter').oninput=renderMorphList;
}
function updateHumanUI(){
  const on=!!HUM.A;
  for(const k in humUI){const dis=!on||(k==='height'&&hm.mode);humUI[k].row.classList.toggle('dis',dis);humUI[k].row.title=!on?'Only for the built-in model':dis?'Set by the heads-tall build':''}
  document.querySelectorAll('#humModes button').forEach(b=>b.classList.toggle('on',HMODES[b.textContent]===(hm.mode|0)));
}
// Anny's detailed body sliders (face ones are left out: the head is a sculpt)
let MUI=null;   // label -> slider handle of the built #mlist, so syncUI can just set values
function syncMorphList(){
  if(MUI&&HUM.A&&MUI.A===HUM.A.mode){for(const k in MUI.s)MUI.s[k].set(hx[k]||0);return}
  renderMorphList();
}
function renderMorphList(){
  const box=$('#mlist');box.innerHTML='';MUI=null;
  if(!ANNY||!HUM.A){box.textContent=tr('Load the built-in model first.');return}
  const q=($('#mfilter').value||'').toLowerCase().trim().split(/\s+/).filter(Boolean),S={};let g='';
  for(const e of ANNY.SEC){
    if(HEADG.test(e.group))continue;
    const hay=(e.label+' '+e.group+' '+e.neg+' '+e.pos).toLowerCase();if(q.some(w=>!hay.includes(w)))continue;
    if(e.group!==g){g=e.group;const h=document.createElement('h3');h.textContent=g;box.appendChild(h)}
    S[e.label]=slider(box,{label:e.label,min:-1,max:1,step:.01,value:hx[e.label]||0,def:0,lo:e.neg,hi:e.pos,
      onInput:v=>{if(v)hx[e.label]=v;else delete hx[e.label];rebuildSoon()},onChange:commit});
  }
  if(!q.length)MUI={A:HUM.A.mode,s:S};
  if(!box.children.length)box.textContent=tr('No match.');
}

/* ---------- pose UI ---------- */
function jbtn(k,text){const b=document.createElement('button');b.textContent=text;b.dataset.j=k;b.onclick=()=>select(k);return b}
function buildPoseUI(){
  const g=$('#jointGrid');
  const mid=document.createElement('div');mid.className='chips';
  for(const k of ['head','neck','chest','lumbar','pelvis'])mid.appendChild(jbtn(k,JD[k].short));
  g.appendChild(mid);
  const t=document.createElement('table');
  t.innerHTML='<tr><td></td><td style="text-align:center;color:#92999f">Left</td><td style="text-align:center;color:#92999f">Right</td></tr>';
  for(const [base,label] of [['clav','Shoulder blade'],['shoulder','Shoulder'],['elbow','Elbow'],['wrist','Wrist / hand'],['hip','Hip'],['knee','Knee'],['ankle','Ankle']]){
    const tr=document.createElement('tr'),td=()=>tr.appendChild(document.createElement('td'));
    td().textContent=label;td().appendChild(jbtn(base+'L','L'));td().appendChild(jbtn(base+'R','R'));
    t.appendChild(tr);
  }
  g.appendChild(t);

  $('#undo').onclick=undo;$('#redo').onclick=redo;
  $('#resetPose').onclick=()=>{pose=defaultPose();syncUI();applyAll();save();commit()};
  $('#resetJoint').onclick=()=>{
    const reset=k=>{pose[k]=Object.fromEntries(JD[k].dof.map(d=>[d.key,d.def]))};
    reset(sel);if(opts.mirror&&partner(sel))reset(partner(sel));
    renderJoint();update();commit();
  };
  $('#flip').onclick=()=>{
    const np=defaultPose();
    for(const k in JD){
      const j=JD[k];
      if(j.side)Object.assign(np[k],pose[partner(k)]);
      else for(const d of j.dof){const v=pose[k][d.key];np[k][d.key]=(d.key==='tilt'||d.key==='turn')?-v:v}
    }
    pose=np;syncUI();applyAll();save();commit();
  };
  $('#mirror').onchange=e=>{opts.mirror=e.target.checked;queueSave()};
  $('#ground').onchange=e=>{opts.ground=e.target.checked;applyAll();queueSave()};
}
let jointUI=[];
function renderJoint(){
  const k=sel,j=JD[k];if(!j)return;
  $('#jointTitle').textContent=j.label+(j.side?` — ${j.side==='L'?'left':'right'}`:'');
  const bx=$('#jointSliders');bx.innerHTML='';
  jointUI=j.dof.map(d=>({key:d.key,ui:slider(bx,{label:d.label,min:d.min,max:d.max,step:1,value:pose[k][d.key],def:d.def,lo:d.lo,hi:d.hi,unit:d.axis==='custom'?'%':'°',
    onInput:v=>{pose[k][d.key]=v;const o=opts.mirror&&partner(k);if(o)pose[o][d.key]=v;update()},onChange:commit})}));
}
function syncJointSliders(){const p=pose[sel];if(p)for(const e of jointUI)e.ui.set(p[e.key])}
function select(k){
  sel=k;
  document.querySelectorAll('[data-j]').forEach(b=>b.classList.toggle('on',b.dataset.j===k));
  renderJoint();refreshMats();
}

/* ---------- mode ---------- */
function setMode(m){
  opts.mode=m;
  mann.visible=m==='man';hum.visible=m==='human';
  document.querySelectorAll('[data-mode-btn]').forEach(b=>b.classList.toggle('on',b.dataset.modeBtn===m));
  document.querySelectorAll('[data-only]').forEach(e=>{e.hidden=e.dataset.only!==m});
  if(m==='human'&&!HUM.ready&&!HUM.loading)loadHuman();
  syncUI();applyAll();refreshMats();queueSave();
}
document.querySelectorAll('[data-mode-btn]').forEach(b=>b.onclick=()=>{setMode(b.dataset.modeBtn);commit()});

/* ---------- view UI ---------- */
function buildViewUI(){
  const ls=$('#lightSliders');
  slider(ls,{label:'Light direction',min:-180,max:180,value:opts.az,def:35,unit:'°',onInput:v=>{opts.az=v;setLight();queueSave()}});
  slider(ls,{label:'Light height',min:5,max:85,value:opts.el,def:50,unit:'°',onInput:v=>{opts.el=v;setLight();queueSave()}});
  // field of view: narrow = flat "telephoto" look, wide = dramatic perspective. The camera dollies so the figure keeps its size.
  const setFov=(f,dolly)=>{
    f=clamp(+f||35,15,75);
    if(dolly){const off=camera.position.clone().sub(controls.target);camera.position.copy(controls.target).addScaledVector(off,Math.tan(camera.fov*DEG/2)/Math.tan(f*DEG/2))}   // read the offset BEFORE moving the camera
    camera.fov=opts.fov=f;camera.updateProjectionMatrix();controls.update();
  };
  setFov(opts.fov,false);
  slider(ls,{label:'Field of view',min:15,max:75,value:opts.fov,def:35,unit:'°',onInput:v=>{setFov(v,true);queueSave()}});
  $('#shading').value=opts.shading;$('#bg').value=opts.bg;
  $('#shading').onchange=e=>{opts.shading=e.target.value;mats=buildMats(opts.shading);refreshMats();queueSave()};
  $('#bg').onchange=e=>{opts.bg=e.target.value;setBg(opts.bg);queueSave()};
  const bind=(id,k,fn)=>{const c=$(id);c.checked=opts[k];c.onchange=()=>{opts[k]=c.checked;fn&&fn();queueSave()}};
  bind('#oShadows','shadows',setLight);
  bind('#oGrid','grid',()=>{grid.visible=opts.grid});
  bind('#oRuler','ruler',updateGuides);
  bind('#oHi','highlight',refreshMats);
  bind('#oHandles','handles');
  $('#mirror').checked=opts.mirror;$('#ground').checked=opts.ground;

  const download=(blob,name)=>{const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500)};
  $('#shot').onclick=()=>{
    const h=opts.highlight;opts.highlight=false;shotting=true;refreshMats();updateHandles();
    guides.visible=false;if(typeof tcH!=='undefined')tcH.visible=false;if(typeof skel!=='undefined')skel.visible=false;renderer.render(scene,camera);
    dom.toBlob(b=>download(b,'mannequin.png'));
    if(typeof tcH!=='undefined')tcH.visible=true;guides.visible=opts.ruler;opts.highlight=h;shotting=false;refreshMats();
  };
  $('#save').onclick=()=>download(new Blob([JSON.stringify({v:3,mode:opts.mode,body,hm,hx,pose,root:rootState()},null,1)],{type:'application/json'}),'mannequin-pose.json');
  $('#load').onclick=()=>$('#file').click();
  $('#file').onchange=async e=>{
    const f=e.target.files[0];if(!f)return;
    try{loadState(JSON.parse(await f.text()));syncUI();applyAll();save();commit()}catch(err){alert('Could not read that file.')}
    e.target.value='';
  };
}

function syncUI(){
  for(const k in bodyUI)bodyUI[k].set(body[k]);
  for(const k in humUI)humUI[k].set(hm[k]);
  renderJoint();syncMorphList();
}

/* ---------- camera ---------- */
function frame(){
  const h=curHeight();
  controls.target.set(0,h*.52,0);
  const dir=camera.position.clone().sub(controls.target).normalize();
  camera.position.copy(controls.target).addScaledVector(dir,Math.max(1.2,h*2.5));
  controls.update();
}
const VIEWS={front:[0,.08,1],side:[1,.08,0],back:[0,.08,-1],three:[.65,.22,.75],top:[0,1,.001]};
function setView(n){
  const dist=camera.position.distanceTo(controls.target);
  camera.position.copy(controls.target).addScaledVector(new V3(...VIEWS[n]).normalize(),dist);
  controls.update();
}
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>setView(b.dataset.view));
$('#frame').onclick=frame;

// keyboard
addEventListener('keydown',e=>{
  if(!(e.ctrlKey||e.metaKey)||/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)&&e.target.type!=='range')return;
  const k=e.key.toLowerCase();
  if(k==='z'){e.preventDefault();e.shiftKey?redo():undo()}
  else if(k==='y'){e.preventDefault();redo()}
});

// resize + loop
function resize(){const w=view.clientWidth,h=view.clientHeight;if(!w||!h)return;renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix()}
new ResizeObserver(resize).observe(view);
(function loop(){
  if(HUM.eggDirty&&opts.mode==='human')rebuildEgg();
  controls.update();updateHandles();if(typeof updateExtras==='function')updateExtras();
  renderer.render(scene,camera);
  requestAnimationFrame(loop);
})();

/* ===================================================================== INIT */
(function init(){
  let st=null;
  try{st=JSON.parse(localStorage.getItem(LS)||'null')}catch(e){}
  loadState(st);try{localStorage.removeItem('form-hmap')}catch(e){}   // old slider-to-morph overrides: not used any more
  if(st&&st.opts)for(const k in opts)if(k in st.opts)opts[k]=st.opts[k];
  const wantMode=opts.mode==='human'?'human':'man';
  opts.mode='man';
  mats=buildMats(opts.shading);
  setBg(opts.bg);setLight();
  buildBodyUI();buildHumanUI();buildPoseUI();buildViewUI();
  select('head');
  setMode(wantMode);
  commit();
  resize();
  camera.position.set(2.4,1.6,3.4);
  frame();setView('three');
})();

/* ===================================================================== FORM v4 EXTRAS */
const dl=(blob,name)=>{const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500)};
const esc=t=>String(t).replace(/[<>&"]/g,'');
{
  let st=null;try{st=JSON.parse(localStorage.getItem(LS)||'null')}catch(e){}
  opts.guard=st&&st.opts&&typeof st.opts.guard==='boolean'?st.opts.guard:true;
  opts.relax=st&&st.opts&&typeof st.opts.relax==='number'?st.opts.relax:.45;
}

/* ---------- pose guard: collisions ---------- */
const _d1=new V3(),_d2=new V3(),_r=new V3();
function segDist(p1,q1,p2,q2){
  _d1.subVectors(q1,p1);_d2.subVectors(q2,p2);_r.subVectors(p1,p2);
  const a=_d1.dot(_d1),e=_d2.dot(_d2),f=_d2.dot(_r);let s,t;
  if(a<=1e-12&&e<=1e-12)return _r.length();
  if(a<=1e-12){s=0;t=clamp(f/e,0,1)}
  else{
    const c=_d1.dot(_r);
    if(e<=1e-12){t=0;s=clamp(-c/a,0,1)}
    else{
      const b=_d1.dot(_d2),den=a*e-b*b;
      s=den>1e-12?clamp((b*f-c*e)/den,0,1):0;t=(b*s+f)/e;
      if(t<0){t=0;s=clamp(-c/a,0,1)}else if(t>1){t=1;s=clamp((b-c)/a,0,1)}
    }
  }
  return p1.clone().addScaledVector(_d1,s).distanceTo(p2.clone().addScaledVector(_d2,t));
}
function collisionE(){
  const H=curHeight(),J=jpos,mid=(a,b,f)=>a.clone().lerp(b,f);
  const R=HUM.A&&(HUM.A.rad||(HUM.A.rad=annyRadii(HUM.A))),rr=(k,f)=>R?R[k]:f*H;   // Anny: measured thickness of this very body; otherwise fractions of height
  const torso={a:J('pelvis'),b:J('neck'),r:rr('torso',.07)};
  const hd=J('head'),hc=hd.clone().lerp(effHead(),.7),head={a:hc,b:hc,r:rr('head',.06)};
  const arm={},leg={};
  for(const S of ['L','R']){
    const sh=J('shoulder'+S),el=J('elbow'+S),wr=J('wrist'+S),tip=wr.clone().add(wr.clone().sub(el).setLength(.055*H));
    arm[S]={U:{a:mid(sh,el,.35),b:el,r:rr('U',.022)},F:{a:el,b:wr,r:rr('F',.018)},Hn:{a:wr,b:tip,r:rr('Hn',.02)}};
    const hp=J('hip'+S),kn=J('knee'+S),an=J('ankle'+S);
    leg[S]={T:{a:mid(hp,kn,.4),b:kn,r:rr('T',.035)},S:{a:kn,b:an,r:rr('S',.028)}};
  }
  const pairs=[];
  for(const S of ['L','R']){
    const O=S==='L'?'R':'L';
    for(const k of ['U','F','Hn']){pairs.push([arm[S][k],torso],[arm[S][k],head])}
    for(const k of ['F','Hn'])for(const l of ['L','R'])pairs.push([arm[S][k],leg[l].T]);
    for(const k of ['F','Hn'])for(const k2 of ['U','F','Hn'])if(S==='L')pairs.push([arm.L[k],arm.R[k2]],[arm.R[k],arm.L[k2]]);
  }
  for(const a of ['T','S'])for(const b of ['T','S'])pairs.push([leg.L[a],leg.R[b]]);
  let E=0;
  for(const [A,B] of pairs){const pen=A.r+B.r-segDist(A.a,A.b,B.a,B.b)-.0023*H;if(pen>0)E+=pen*pen}
  return E;
}
const penalty=()=>{applyPose();return collisionE()};
function resolveCollisions(){
  const vars=[];
  for(const S of ['L','R'])vars.push(['shoulder'+S,'raise'],['shoulder'+S,'swing'],['elbow'+S,'bend'],['hip'+S,'out'],['hip'+S,'swing'],['knee'+S,'bend']);
  let E=penalty();
  const tol=1e-7*(curHeight()/1.76)**2;
  for(let it=0;it<30&&E>tol;it++){
    let moved=false;
    for(const [j,k] of vars){
      const d=JD[j].dof.find(x=>x.key===k),o=pose[j][k];let best=E,bv=o;
      for(const st of [-4,4]){const t=clamp(o+st,d.min,d.max);if(t===o)continue;pose[j][k]=t;const e=penalty();if(e<best-1e-9){best=e;bv=t}}
      pose[j][k]=bv;if(bv!==o){E=best;moved=true}
    }
    if(!moved)break;
  }
  applyPose();
}
function commitGuard(){
  if(!opts.guard)return;
  const take=()=>{const e=effPose();if(e!==pose)for(const k in pose)Object.assign(pose[k],e[k])};
  take();resolveCollisions();take();
  syncUI();applyAll();save();commit();
}

/* ---------- pose import (FORM, plus best-effort Euler / quaternion / bend-turn-tilt JSON) ---------- */
function jointFromName(raw){
  const s=String(raw).replace(/([a-z])([A-Z])/g,'$1_$2').toLowerCase().replace(/^.*[:|]/,'');
  const L=/(^|[^a-z])l([^a-z]|$)|left/.test(s),R=/(^|[^a-z])r([^a-z]|$)|right/.test(s),side=L?'L':R?'R':null;
  const t=s.replace(/left|right/g,'').replace(/(^|[^a-z])[lr]([^a-z]|$)/g,'$1$2').replace(/[^a-z0-9]/g,'');
  const T=[[/^(pelvis|hips|root)$/,'pelvis'],[/clav|collar/,'clav'],[/forearm|lowerarm|elbow|arm2/,'elbow'],[/upperarm|shoulder|^arm|arm$|arm1/,'shoulder'],
    [/hand|wrist/,'wrist'],[/calf|shin|lowerleg|knee|leg2/,'knee'],[/thigh|upperleg|upleg|^leg|leg$|leg1|hip/,'hip'],[/foot|ankle/,'ankle'],
    [/head/,'head'],[/neck/,'neck'],[/chest|thorax|ribcage|spine2|spine3|torso/,'chest'],[/abdomen|waist|lumbar|spine1?$|stomach|belly/,'lumbar']];
  for(const [re,ty] of T)if(re.test(t)){
    if(['pelvis','head','neck','chest','lumbar'].includes(ty))return ty;
    return side?ty+side:null;
  }
  return null;
}
function collect(o,name,out){
  if(Array.isArray(o)){
    if(o.length>=3&&o.length<=4&&o.every(v=>typeof v==='number')){if(name)out.push([name,o]);return}
    for(const e of o)if(e&&typeof e==='object'){
      const n=e.name??e.joint??e.bone??e.id;
      if(typeof n==='string')out.push([n,e.rotation??e.rot??e.quaternion??e.euler??e.values??e]);else collect(e,name,out);
    }
  }else if(o&&typeof o==='object'){
    if(name&&('bend' in o||'turn' in o||'tilt' in o||('x' in o&&'y' in o&&'z' in o)))out.push([name,o]);
    else for(const k in o)collect(o[k],k,out);
  }
}
function vec(v){   // -> {a:[x,y,z], q:true if already radians from a quaternion}
  const quat=(x,y,z,w)=>{const e=new THREE.Euler().setFromQuaternion(new Q(x,y,z,w).normalize(),'XYZ');return {a:[e.x,e.y,e.z],q:true}};
  if(Array.isArray(v)){if(v.length===4)return quat(v[0],v[1],v[2],v[3]);if(v.length===3)return {a:v.slice(),q:false}}
  else if(v&&typeof v==='object'){
    if('bend' in v||'turn' in v||'tilt' in v)return {a:[v.tilt||0,v.turn||0,v.bend||0],q:false};
    if('w' in v&&'x' in v)return quat(v.x,v.y,v.z,v.w);
    if('x' in v)return {a:[v.x||0,v.y||0,v.z||0],q:false};
  }
  return null;
}
function setEuler(k,x,y,z){
  const j=JD[k],p=pose[k],s=j.s||1,set=(key,v)=>{const d=j.dof.find(q=>q.key===key);if(d)p[key]=clamp(v,d.min,d.max)};
  const base=k.replace(/[LR]$/,'');
  if(!j.side){set('bend',x);set('tilt',-z);set('turn',y)}
  else if(base==='shoulder'){set('raise',s*z);set('swing',-x);set('twist',-s*y)}
  else if(base==='hip'){set('swing',-x);set('out',s*z);set('twist',-s*y)}
  else if(base==='elbow'||base==='knee'){set('bend',Math.abs(Math.abs(x)>=Math.abs(z)?x:z));if(base==='elbow')set('twist',-s*y)}
  else if(base==='wrist'){set('bend',-s*z);set('tilt',-x)}
  else if(base==='ankle'){set('flex',-x);set('roll',-s*z);set('twist',-s*y)}
  else if(base==='clav'){set('shrug',s*z);set('reach',-s*y)}
}
function importPose(o){
  if(o&&o.pose&&typeof o.pose==='object'&&!Array.isArray(o.pose)&&o.pose.head){loadState(o);return 'FORM pose loaded as it is. Pose guard is off; tick it to correct the pose.'}
  const ent=[];collect(o,'',ent);
  const vs=ent.map(([n,v])=>[n,vec(v)]).filter(e=>e[1]);
  if(!vs.length)return 'No joint rotations found in this file. Send me a sample of it and I will add support.';
  let mx=0;for(const [,v] of vs)if(!v.q)for(const a of v.a)mx=Math.max(mx,Math.abs(a));
  const kd=mx>0&&mx<=6.3?1/DEG:1;
  pose=defaultPose();const ok=[],bad=[];
  for(const [n,v] of vs){
    const jk=jointFromName(n);if(!jk||!JD[jk]){bad.push(n);continue}
    const f=v.q?1/DEG:kd;setEuler(jk,v.a[0]*f,v.a[1]*f,v.a[2]*f);ok.push(n);
  }
  return `Imported ${ok.length} joints${bad.length?'; not recognised: '+bad.slice(0,12).join(', '):''}. This is a best-effort read: check the pose, and send me the file if it looks wrong. Pose guard is off; tick it to correct the pose.`;
}

/* ---------- GLB export (posed, baked mesh) ---------- */
async function exportGLB(){
  const {GLTFExporter}=await import('three/addons/exporters/GLTFExporter.js');
  figure.updateMatrixWorld(true);
  const sc=new THREE.Scene(),mat=new THREE.MeshStandardMaterial({color:mats.colBase,roughness:.8}),jm=new THREE.MeshStandardMaterial({color:0xa89b8b,roughness:.8});
  const add=(g,m,n)=>{const mm=new THREE.Mesh(g,m);mm.name=n;sc.add(mm)};
  if(opts.mode==='man'){
    let i=0;mann.traverse(o=>{if(o.isMesh&&o.visible)add(o.geometry.clone().applyMatrix4(o.matrixWorld),o.userData.kind==='joint'?jm:mat,'part'+(i++))});
  }else{
    if(!HUM.ready){impNote('Human model is not loaded yet.');return}
    HUM.dirtySkin=true;skinNow();
    for(const PT of HUM.parts){
      if(!PT.mesh.visible)continue;
      const g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.BufferAttribute(PT.out.slice(),3));
      g.setAttribute('normal',new THREE.BufferAttribute(PT.nrm.slice(),3));
      g.setIndex(new THREE.BufferAttribute(PT.index.slice(),1));
      add(g.applyMatrix4(hum.matrixWorld),PT===HUM.bodyP?mat:jm,PT===HUM.bodyP?'body':'underwear');
    }
  }
  new GLTFExporter().parse(sc,res=>dl(new Blob([res],{type:'model/gltf-binary'}),'mannequin-posed.glb'),err=>impNote('GLB export failed: '+err),{binary:true});
}
const impNote=t=>{const e=$('#impStat');if(e)e.textContent=t};

/* ---------- UI wiring ---------- */
{
  $('#ground').closest('label').insertAdjacentHTML('afterend','<label class="chk"><input type="checkbox" id="oGuard"> Pose guard (humanly possible poses only)</label>');
  const gc=$('#oGuard');gc.checked=opts.guard;
  gc.onchange=()=>{opts.guard=gc.checked;if(opts.guard)commitGuard();else applyAll();queueSave()};

  const rx=document.createElement('div');$('#resetHum').parentElement.before(rx);
  slider(rx,{label:'Skin smoothing',min:0,max:1,step:.01,value:opts.relax,def:.45,lo:'raw',hi:'smooth',
    onInput:v=>{opts.relax=v;HUM.dirtySkin=true;HUM.eggDirty=true;queueSave()}});

  $('#load').textContent='Load / import pose';
  $('#save').insertAdjacentHTML('afterend','<button id="glb">Export GLB</button>');
  $('#save').parentElement.insertAdjacentHTML('afterend','<div class="note" id="impStat"></div>');
  $('#glb').onclick=exportGLB;
  $('#file').onchange=async e=>{
    const f=e.target.files[0];e.target.value='';if(!f)return;
    let o;try{o=JSON.parse(await f.text())}catch(err){impNote('That file is not valid JSON.');return}
    const msg=importPose(o);
    opts.guard=false;gc.checked=false;
    syncUI();applyAll();save();commit();impNote(msg);
  };
  $('#jointSliders').addEventListener('change',()=>commitGuard());
  let wasDrag=false;
  dom.addEventListener('pointermove',()=>{if(drag)wasDrag=true});
  dom.addEventListener('pointerup',()=>{if(wasDrag){wasDrag=false;commitGuard()}});
  applyAll();
}
/* ===== FORM v5: gizmo, rig tools, props ===== */
var extrasReady=false;
const tc=new TransformControls(camera,dom),tcH=tc.getHelper();scene.add(tcH);tc.size=.85;
const proxy=new THREE.Object3D();scene.add(proxy);
const gz={target:'joint',prop:null},FQ=new Q(),FQi=new Q(),GQ=new Q(),EU=new THREE.Euler();
let gdrag=false,pmode='translate';
function rootState(){return [figure.position.x,figure.position.z,figure.rotation.x,figure.rotation.y,figure.rotation.z].map(v=>+v.toFixed(4))}
function setRoot(r){if(Array.isArray(r)&&r.length===5&&r.every(Number.isFinite)){figure.position.x=r[0];figure.position.z=r[1];figure.rotation.set(r[2],r[3],r[4])}else{figure.position.x=figure.position.z=0;figure.rotation.set(0,0,0)}}
function jointFrame(k,out){
  if(opts.mode==='man')nodes[k].parent.getWorldQuaternion(out);
  else{const b=HUM.map[k][0].bone,d=HUM.drv.find(x=>x.bone===b);b.parent.getWorldQuaternion(out);if(d)out.multiply(d.rpInv)}
  return out;
}
function syncProxy(){
  if(!rigReady()||!JD[sel])return;
  proxy.position.copy(jpos(sel));
  proxy.quaternion.copy(jointFrame(sel,FQ)).multiply(dq[sel]);proxy.updateMatrixWorld();
}
function jointFromProxy(){
  const j=JD[sel];
  jointFrame(sel,FQ);FQi.copy(FQ).invert();GQ.copy(FQi).multiply(proxy.quaternion);
  EU.setFromQuaternion(GQ,j.order);const v={x:EU.x,y:EU.y,z:EU.z},o=opts.mirror&&partner(sel);
  for(const d of j.dof){if(d.axis==='custom')continue;const val=clamp(v[d.axis]/DEG/d.sign,d.min,d.max);pose[sel][d.key]=val;if(o)pose[o][d.key]=val}
  update();syncJointSliders();
  proxy.quaternion.copy(FQ).multiply(dq[sel]);
}
function gizmoSet(){
  tc.detach();const g=gz.target;tc.showX=tc.showY=tc.showZ=true;
  tc.size=(!gz.prop&&g==='joint')?.5:.85;   // the joint rings sit on the figure, so keep them small enough not to hide the body
  if(gz.prop){tc.attach(gz.prop);tc.setMode(pmode)}
  else if(g==='joint'&&rigReady()){syncProxy();tc.attach(proxy);tc.setMode('rotate')}
  else if(g==='move'){tc.attach(figure);tc.setMode('translate');tc.showY=false}
  else if(g==='spin'){tc.attach(figure);tc.setMode('rotate')}
  document.querySelectorAll('[data-gz]').forEach(b=>b.classList.toggle('on',!gz.prop&&b.dataset.gz===g));
}
tc.addEventListener('dragging-changed',e=>{gdrag=e.value;controls.enabled=!e.value;if(!e.value&&!gz.prop){settle();save();commit();commitGuard()}});
tc.addEventListener('objectChange',()=>{if(gz.prop)return;if(tc.object===proxy)jointFromProxy();else settle()});

/* skeleton overlay */
const BONES=[['pelvis','lumbar'],['lumbar','chest'],['chest','neck'],['neck','head']];
for(const S of ['L','R']){BONES.push(['chest','clav'+S],['clav'+S,'shoulder'+S],['shoulder'+S,'elbow'+S],['elbow'+S,'wrist'+S],['pelvis','hip'+S],['hip'+S,'knee'+S],['knee'+S,'ankle'+S])}
const skelGeo=new THREE.BufferGeometry();skelGeo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(BONES.length*6),3));
const skel=new THREE.LineSegments(skelGeo,new THREE.LineBasicMaterial({color:0xe2a46c,depthTest:false,transparent:true}));
skel.renderOrder=6;skel.frustumCulled=false;skel.visible=false;scene.add(skel);opts.skel=false;
function updateExtras(){
  if(!extrasReady)return;
  if(!gdrag){
    if(tc.object===proxy){if(rigReady())syncProxy();else tc.detach()}
    else if(!tc.object&&gz.target==='joint'&&!gz.prop&&rigReady())gizmoSet();
  }
  skel.visible=opts.skel&&rigReady();
  if(skel.visible){const a=skelGeo.attributes.position.array;let i=0;for(const [p,q] of BONES){jpos(p).toArray(a,i);jpos(q).toArray(a,i+3);i+=6}skelGeo.attributes.position.needsUpdate=true}
}

/* rig tools */
function sym(from){
  const to=from==='L'?'R':'L';
  for(const k in JD){const j=JD[k];if(j.side===from)Object.assign(pose[k.slice(0,-1)+to],pose[k]);else if(!j.side)for(const d of j.dof)if(d.key==='tilt'||d.key==='turn')pose[k][d.key]=0}
  syncUI();applyAll();save();commit();commitGuard();
}
$('#symL').onclick=()=>sym('L');$('#symR').onclick=()=>sym('R');
$('#rndPose').onclick=()=>{
  for(const k in JD)for(const d of JD[k].dof)pose[k][d.key]=Math.round(lerp(d.def,d.min+Math.random()*(d.max-d.min),.45));
  syncUI();applyAll();save();commit();commitGuard();
};
$('#oSkel').onchange=e=>{opts.skel=e.target.checked};
document.querySelectorAll('[data-gz]').forEach(b=>b.onclick=()=>{gz.target=b.dataset.gz;gz.prop=null;gizmoSet();propUI()});

/* props */
const props=[],PM=new THREE.MeshStandardMaterial({color:0x8a97a3,roughness:.85});
const bx=(w,h,d,x,y,z,g)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),PM);m.position.set(x,y,z);g.add(m)};
const cy=(r,h,x,y,z,g)=>{const m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,h,24),PM);m.position.set(x,y,z);g.add(m)};
const sp=(r,g)=>{const m=new THREE.Mesh(new THREE.SphereGeometry(r,28,18),PM);m.position.y=r;g.add(m)};
const PROPS={
 Chair:g=>{bx(.44,.04,.44,0,.45,0,g);bx(.44,.46,.03,0,.7,-.205,g);for(const a of[-1,1])for(const b of[-1,1])bx(.04,.43,.04,a*.2,.215,b*.2,g)},
 Stool:g=>{cy(.17,.04,0,.62,0,g);for(const a of[0,2.09,4.19])bx(.03,.6,.03,Math.sin(a)*.13,.3,Math.cos(a)*.13,g)},
 Bench:g=>{bx(1.2,.05,.38,0,.45,0,g);for(const a of[-1,1])bx(.05,.43,.34,a*.54,.215,0,g)},
 Table:g=>{bx(1,.04,.6,0,.74,0,g);for(const a of[-1,1])for(const b of[-1,1])bx(.05,.72,.05,a*.46,.36,b*.26,g)},
 Box:g=>bx(.5,.5,.5,0,.25,0,g),Cylinder:g=>cy(.25,.5,0,.25,0,g),Sphere:g=>sp(.25,g),Ball:g=>sp(.12,g),
 Steps:g=>{for(let i=0;i<4;i++)bx(.9,.18*(i+1),.3,0,.09*(i+1),-i*.3,g)},
 Wall:g=>bx(2,2.2,.1,0,1.1,0,g),Staff:g=>cy(.015,1.6,0,.8,0,g)
};
function propUI(){
  $('#propTitle').textContent=gz.prop?'Selected: '+gz.prop.userData.prop:'No prop selected';
  document.querySelectorAll('[data-pm]').forEach(b=>b.classList.toggle('on',!!gz.prop&&b.dataset.pm===pmode));
}
function selectProp(g){gz.prop=g;gizmoSet();propUI()}
// slide the new prop sideways from its start point until it no longer overlaps an existing one
function freeSpot(g,x0,z0){
  const others=props.map(o=>new THREE.Box3().setFromObject(o).expandByScalar(.08));
  for(let k=0;k<80;k++){
    g.position.set(x0+k*.1,0,z0);g.updateMatrixWorld(true);
    const b=new THREE.Box3().setFromObject(g);
    if(!others.some(o=>o.intersectsBox(b)))return;
  }
}
function addProp(n){
  const g=new THREE.Group();PROPS[n](g);g.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true});
  g.userData.prop=n;
  if(n==='Wall')freeSpot(g,0,-1.2);else freeSpot(g,.9,0);   // a wall belongs behind the figure; everything else beside it
  scene.add(g);props.push(g);selectProp(g);
}
for(const n in PROPS){const b=document.createElement('button');b.textContent=n;b.onclick=()=>addProp(n);$('#propChips').appendChild(b)}
document.querySelectorAll('[data-pm]').forEach(b=>b.onclick=()=>{pmode=b.dataset.pm;if(gz.prop)gizmoSet();propUI()});
$('#pSnap').onchange=e=>{const on=e.target.checked;tc.setTranslationSnap(on ? .05 : null);tc.setRotationSnap(on ? 15*DEG : null);tc.setScaleSnap(on ? .1 : null)};
$('#pDup').onclick=()=>{if(!gz.prop)return;const c=gz.prop.clone(true);c.position.x+=.3;scene.add(c);props.push(c);selectProp(c)};
$('#pFloor').onclick=()=>{if(!gz.prop)return;gz.prop.updateMatrixWorld(true);gz.prop.position.y-=new THREE.Box3().setFromObject(gz.prop).min.y};
const rmProp=g=>{scene.remove(g);props.splice(props.indexOf(g),1)};
$('#pDel').onclick=()=>{if(!gz.prop)return;rmProp(gz.prop);gz.prop=null;gizmoSet();propUI()};
$('#pClear').onclick=()=>{props.slice().forEach(rmProp);gz.prop=null;gizmoSet();propUI()};
let pd=null;
dom.addEventListener('pointerdown',e=>{pd=e.button===0?{x:e.clientX,y:e.clientY}:null});
dom.addEventListener('pointerup',e=>{
  const p0=pd;pd=null;
  if(!p0||drag||gdrag||tc.axis||Math.hypot(e.clientX-p0.x,e.clientY-p0.y)>4)return;
  setRay(e);
  const ph=ray.intersectObjects(props,true)[0],
        cand=opts.mode==='man'?pickables.filter(m=>m.visible):(HUM.ready?[HUM.body].filter(Boolean):[]),
        fh=ray.intersectObjects(cand,false)[0];
  if(ph&&(!fh||ph.distance<fh.distance)){let o=ph.object;while(o.parent&&!o.userData.prop)o=o.parent;selectProp(o)}
  else if(fh&&gz.prop){gz.prop=null;gizmoSet();propUI()}
});
gizmoSet();propUI();extrasReady=true;
/* ===== FORM v6: camera, theme, pose library, BVH ===== */
controls.mouseButtons.MIDDLE=THREE.MOUSE.PAN;
controls.touches.TWO=THREE.TOUCH.DOLLY_PAN;
dom.addEventListener('auxclick',e=>e.preventDefault());

/* theme */
function setTheme(t,sync){
  document.documentElement.dataset.theme=t;$('#theme').value=t;
  try{localStorage.setItem('form-theme',t)}catch(e){}
  hMats.idle.color.set(t==='light'?0x55524d:0xf0e6d8);hMats.hot.color.set(t==='light'?0x000000:0xffffff);
  if(sync){opts.bg=t==='light'?'light':'dark';$('#bg').value=opts.bg;setBg(opts.bg);queueSave()}
}
$('#theme').onchange=e=>setTheme(e.target.value,true);
{let t=null;try{t=localStorage.getItem('form-theme')}catch(e){}
 setTheme(t||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'),true)}

/* pose library */
let lib=[],bvh=null;try{lib=JSON.parse(localStorage.getItem('form-poselib')||'[]')}catch(e){}
const libNote=t=>{$('#libStat').textContent=t};
const saveLib=()=>{try{localStorage.setItem('form-poselib',JSON.stringify(lib))}catch(e){libNote('Library storage is full. Export it, then delete some poses.')}};
const poseCopy=()=>JSON.parse(JSON.stringify(pose));
const dlJSON=(o,n)=>dl(new Blob([JSON.stringify(o)],{type:'application/json'}),n);
function applyLib(p){
  const np=defaultPose();
  for(const jk in JD)for(const d of JD[jk].dof){const v=p&&p[jk]&&p[jk][d.key];if(Number.isFinite(v))np[jk][d.key]=clamp(v,d.min,d.max)}
  pose=np;syncUI();applyAll();save();commit();commitGuard();
}
function renderLib(){
  const box=$('#libList'),f=$('#libFilter').value.toLowerCase();box.innerHTML='';
  lib.forEach((e,i)=>{
    if(f&&!e.name.toLowerCase().includes(f))return;
    const r=document.createElement('div'),a=document.createElement('button'),x=document.createElement('button');r.className='li';
    a.textContent=e.name;a.onclick=()=>applyLib(e.pose);
    x.textContent='×';x.title='Delete';x.onclick=()=>{lib.splice(i,1);saveLib();renderLib()};
    r.append(a,x);box.appendChild(r);
  });
  if(!box.children.length)box.innerHTML='<p class="note">'+(lib.length?'No match.':'No poses yet. Import a pack or a .bvh file, or save the current pose.')+'</p>';
}
$('#libFilter').oninput=renderLib;
$('#libSave').onclick=()=>{const n=prompt('Pose name?');if(n){lib.push({name:n.slice(0,60),pose:poseCopy()});saveLib();renderLib()}};
$('#libExpPose').onclick=()=>dlJSON({format:'form-pose',v:3,pose:poseCopy(),root:rootState()},'pose.json');
$('#libExpAll').onclick=()=>dlJSON({format:'form-poses',poses:lib},'form-poses.json');
$('#libImport').onclick=()=>$('#libFile').click();
$('#libFile').onchange=async e=>{const fs=[...e.target.files];e.target.value='';for(const f of fs)await ingest(await f.text(),f.name)};
$('#libUrl').onkeydown=async e=>{
  if(e.key!=='Enter')return;const u=e.target.value.trim();if(!u)return;
  try{const r=await fetch(u);if(!r.ok)throw Error(r.status);await ingest(await r.text(),u.split('/').pop().split('?')[0]||'pose');e.target.value=''}
  catch(err){libNote('Could not fetch that link ('+err.message+'). The host must allow cross-origin requests; raw.githubusercontent.com and jsDelivr do.')}
};
async function ingest(text,name){
  const nm=name.replace(/\.[^.]+$/,'');
  if(/^\s*HIERARCHY/.test(text)){bvhLoad(text,nm);return}
  let o;try{o=JSON.parse(text)}catch(e){libNote('That is not a .bvh file or valid JSON.');return}
  if(o.format==='cuteboii-project'||o.format==='cuteboii-body'){openObj(o);return}
  if(Array.isArray(o.poses)){
    let n=0;for(const p of o.poses)if(p&&p.pose&&p.pose.head){lib.push({name:String(p.name||nm+' '+(n+1)).slice(0,60),pose:p.pose});n++}
    saveLib();renderLib();libNote(n+' poses added.');return;
  }
  if(o.pose&&o.pose.head){applyLib(o.pose)}
  else{const msg=importPose(o);if(msg.startsWith('No joint')){libNote(msg);return}syncUI();applyAll();save();commit()}
  lib.push({name:nm,pose:poseCopy()});saveLib();renderLib();libNote('Pose added to the library.');
}

/* BVH import: position-based retarget (works whatever the file's rest pose or axes) */
const BR=[[/^(hips|root|pelvis)$/,'pelvis'],[/femur|upleg|upperleg|thigh/,'hip'],[/tibia|calf|shin|lowerleg|leg$/,'knee'],[/foot|ankle/,'ankle'],
  [/radius|forearm|lowerarm/,'elbow'],[/humerus|upperarm|^(left|right|l|r)?arm$/,'shoulder'],[/wrist|hand/,'wrist'],[/head$/,'head'],[/neck/,'neck']];
const SIDE_T='(hipjoint|femur|tibia|foot|toe|clav|humerus|radius|wrist|hand|finger|thumb|upleg|upperleg|leg|arm|forearm|lowerarm|shoulder|thigh|calf|collar)';
const sideOf=s=>new RegExp('^left|^l'+SIDE_T+'|[._\\- ]l$|[._\\- ]left').test(s)?'L':new RegExp('^right|^r'+SIDE_T+'|[._\\- ]r$|[._\\- ]right').test(s)?'R':null;
function parseBVH(txt){
  const tk=txt.split(/\s+/).filter(Boolean),J=[],st=[];let i=0,nc=0,cur=null;
  while(i<tk.length&&tk[i]!=='MOTION'){
    const t=tk[i++];
    if(t==='ROOT'||t==='JOINT'){cur={name:tk[i++],par:st[st.length-1]||null,off:[0,0,0],ch:[],c0:0,idx:J.length};J.push(cur)}
    else if(t==='End'){i++;cur={end:true}}
    else if(t==='{')st.push(cur);
    else if(t==='}')st.pop();
    else if(t==='OFFSET'){if(!cur.end)cur.off=[+tk[i],+tk[i+1],+tk[i+2]];i+=3}
    else if(t==='CHANNELS'){const n=+tk[i++];cur.ch=tk.slice(i,i+n);cur.c0=nc;nc+=n;i+=n}
  }
  if(i>=tk.length)throw Error('no MOTION section');
  i++;if(!/Frames/.test(tk[i]||''))throw Error('no frame count');
  i++;const N=+tk[i++];i+=3;
  const fr=new Float32Array(N*nc);for(let k=0;k<fr.length;k++)fr[k]=+tk[i+k];
  if(!J.length||!fr.length||!isFinite(fr[0]))throw Error('empty or malformed');
  return {J,N,nc,fr};
}
const _bt=new THREE.Matrix4();
function bvhFK(B,f,rest){
  const W=[],o=f*B.nc;
  for(const j of B.J){
    const m=new THREE.Matrix4().makeTranslation(j.off[0],j.off[1],j.off[2]);
    if(!rest)j.ch.forEach((c,k)=>{
      const v=B.fr[o+j.c0+k],a=c[0].toUpperCase();
      if(/position/i.test(c)){if(!j.par)m.multiply(_bt.makeTranslation(a==='X'?v:0,a==='Y'?v:0,a==='Z'?v:0))}   // like MakeHuman: only the root may translate (some exporters repeat each joint's OFFSET as a position channel)
      else{const r=v*DEG;m.multiply(a==='X'?_bt.makeRotationX(r):a==='Y'?_bt.makeRotationY(r):_bt.makeRotationZ(r))}
    });
    if(j.par)m.premultiply(W[j.par.idx]);
    W.push(m);
  }
  return W;
}
function bvhRoles(B){
  const R={};
  for(const j of B.J){
    const s=j.name.toLowerCase().replace(/^.*[:|]/,''),hit=BR.find(([re])=>re.test(s));if(!hit)continue;
    const central=/^(pelvis|head|neck)$/.test(hit[1]),sd=central?'':sideOf(s);
    if(!central&&!sd)continue;
    const key=hit[1]+sd;if(!(key in R))R[key]=j.idx;
  }
  return R;
}
const EQ=new THREE.Euler(),rotQ=(x,y,z,o)=>new Q().setFromEuler(EQ.set(x,y,z,o));
const BVH_DEBUG=new URLSearchParams(location.search).has('bvhdebug');   // developer overlay: open the page with ?bvhdebug to draw the retarget skeleton
const dbgLines=new THREE.LineSegments(new THREE.BufferGeometry(),new THREE.LineBasicMaterial({color:0x33bbff,depthTest:false}));
dbgLines.renderOrder=7;dbgLines.frustumCulled=false;dbgLines.visible=BVH_DEBUG;scene.add(dbgLines);
function bvhDebug(f){
  dbgLines.visible=BVH_DEBUG;if(!BVH_DEBUG)return;
  const B=bvh.B,W=bvhFK(B,f),P=W.map(m=>new V3().setFromMatrixPosition(m)),bb=new THREE.Box3().setFromPoints(P),sz=bb.getSize(new V3());
  const s=1.6/Math.max(sz.x,sz.y,sz.z),c=bb.getCenter(new V3()),a=[];
  for(const j of B.J)if(j.par)for(const v of [P[j.par.idx],P[j.idx]])a.push((v.x-c.x)*s+1.4,(v.y-bb.min.y)*s,(v.z-c.z)*s);
  dbgLines.geometry.setAttribute('position',new THREE.Float32BufferAttribute(a,3));
  console.log('[FORM] BVH',{frames:B.N,channels:B.nc,root:B.J[0].name+': '+B.J[0].ch.join(' '),second:(B.J[1]||{}).name+': '+((B.J[1]||{}).ch||[]).join(' ')});
}
function bvhApply(f){
  const B=bvh.B,R=bvh.R,W=bvhFK(B,f),P=k=>new V3().setFromMatrixPosition(W[R[k]]),has=k=>R[k]!==undefined;
  const pp=P('hipL').add(P('hipR')).multiplyScalar(.5),nk=P('neck');
  const ax=new V3().subVectors(P('hipL'),P('hipR')).normalize(),ay=new V3().subVectors(nk,pp);
  ay.addScaledVector(ax,-ay.dot(ax)).normalize();
  /* Body basis. By default it follows the posed hips/spine, which also straightens any pelvis tilt or spine lean (the whole
     body gets rolled upright). For an upright-ish pose that is wrong: the reference keeps gravity, so shoulders stay level while
     the pelvis may tilt. Then "up" is the file's own rest-pose up axis and only the heading (yaw) is normalised. A pose that leans
     or lies past ~35° keeps the body-relative basis, since the rig's hips/waist limits could not follow it anyway. */
  const Wr=bvhFK(B,0,true),Pr=k=>new V3().setFromMatrixPosition(Wr[R[k]]);
  const upR=new V3().subVectors(Pr('neck'),Pr('hipL').add(Pr('hipR')).multiplyScalar(.5)),axR=new V3().subVectors(Pr('hipL'),Pr('hipR')).normalize();
  upR.addScaledVector(axR,-upR.dot(axR)).normalize();
  const COS35=Math.cos(35*DEG);
  if(ay.dot(upR)>COS35&&Math.abs(ax.dot(upR))<Math.sin(35*DEG)){
    ay.copy(upR);ax.addScaledVector(upR,-ax.dot(upR)).normalize();
  }
  const az=new V3().crossVectors(ax,ay),Q0=figure.quaternion;
  const dv=(a,b)=>{const d=b.clone().sub(a);return new V3(d.dot(ax),d.dot(ay),d.dot(az)).normalize().applyQuaternion(Q0)};
  const bwv=v=>new V3(v.dot(ax),v.dot(ay),v.dot(az)).applyQuaternion(Q0);   // BVH-world vector -> figure world
  const loc=(k,d)=>d.clone().applyQuaternion(jointFrame(k,new Q()).invert());   // world direction -> the joint's parent frame
  opts.guard=false;{const g=$('#oGuard');if(g)g.checked=false}
  const mm=opts.mirror;opts.mirror=false;
  pose=defaultPose();applyPose();
  const mid=jpos('hipL').add(jpos('hipR')).multiplyScalar(.5),dist=(a,b)=>jpos(a).distanceTo(jpos(b));
  const Ln={neck:jpos('neck').distanceTo(mid),head:effHead().distanceTo(jpos('neck'))};
  for(const S of ['L','R'])Ln[S]={u:dist('shoulder'+S,'elbow'+S),f:dist('elbow'+S,'wrist'+S),t:dist('hip'+S,'knee'+S),s:dist('knee'+S,'ankle'+S)};
  const hq=()=>jointFrame('head',new Q()).multiply(dq.head),hq0=has('head')?hq():null;   // head rotation at the default pose
  /* pelvis tilt: the basis above keeps gravity, so a dropped hip in the BVH has to come from the pelvis joint itself.
     Tilt/turn are searched until the rig's hip line points where the BVH's does (the chest/neck solve below then re-levels the shoulders). */
  {
    const hl=dv(P('hipR'),P('hipL')),hp=pose.pelvis,lim={tilt:[-20,20],turn:[-40,40]};
    const cost=()=>{applyPose();return 1-jpos('hipL').sub(jpos('hipR')).normalize().dot(hl)};
    let e=cost();
    if(e>1e-4)for(let st=8;st>.25;){
      let moved=false;
      for(const k of ['tilt','turn'])for(const dir of [-1,1]){
        const old=hp[k],nv=clamp(old+dir*st,lim[k][0],lim[k][1]);if(nv===old)continue;
        hp[k]=nv;const e2=cost();if(e2<e-1e-9){e=e2;moved=true}else hp[k]=old;
      }
      if(!moved)st/=2;
    }
    applyPose();
  }
  if(BVH_DEBUG){
    dbgLines.material.color.set(0x44ff88);
    const a=[],seg=(p,q)=>a.push(p.x,p.y,p.z,q.x,q.y,q.z),nT=mid.clone().addScaledVector(dv(pp,nk),Ln.neck);
    seg(mid,nT);
    for(const S of ['L','R']){
      const sh=jpos('shoulder'+S),e=sh.clone().addScaledVector(dv(P('shoulder'+S),P('elbow'+S)),Ln[S].u),w=e.clone().addScaledVector(dv(P('elbow'+S),P('wrist'+S)),Ln[S].f);
      const hp=jpos('hip'+S),k=hp.clone().addScaledVector(dv(P('hip'+S),P('knee'+S)),Ln[S].t),an=k.clone().addScaledVector(dv(P('knee'+S),P('ankle'+S)),Ln[S].s);
      seg(nT,sh);seg(sh,e);seg(e,w);seg(mid,hp);seg(hp,k);seg(k,an);
    }
    dbgLines.geometry.setAttribute('position',new THREE.Float32BufferAttribute(a,3));dbgLines.visible=true;
  }
  // Position-only IK cannot see a twist about the spine or a turn of the face, so those are fitted separately.
  const fitSearch=(vars,cost)=>{
    let e=cost();
    for(let st=8;st>.25;){
      let moved=false;
      for(const [o,k,lo,hi] of vars)for(const dir of [-1,1]){
        const old=o[k],nv=clamp(old+dir*st,lo,hi);if(nv===old)continue;
        o[k]=nv;const e2=cost();if(e2<e-1e-9){e=e2;moved=true}else o[k]=old;
      }
      if(!moved)st/=2;
    }
    applyPose();
  };
  const fitTorso=()=>{   // chest/waist turn so the shoulder line points where the BVH's does
    if(!has('shoulderL')||!has('shoulderR'))return;
    const sl=dv(P('shoulderR'),P('shoulderL'));
    fitSearch([[pose.chest,'turn',-40,40],[pose.lumbar,'turn',-35,35]],()=>{applyPose();return 1-jpos('shoulderL').sub(jpos('shoulderR')).normalize().dot(sl)});
  };
  const fitHead=()=>{    // head bend/tilt/turn so its forward and up directions follow the BVH head joint
    if(!hq0)return;
    const q=new Q().setFromRotationMatrix(new THREE.Matrix4().extractRotation(W[R.head])),f0=new V3().crossVectors(axR,upR);   // rest world rotations are identity
    const t1=bwv(f0.clone().applyQuaternion(q)),t2=bwv(upR.clone().applyQuaternion(q));
    const F0=new V3(0,0,1).applyQuaternion(Q0),U0=new V3(0,1,0).applyQuaternion(Q0),Qd=hq0.clone().invert(),hp=pose.head;
    fitSearch([[hp,'turn',-50,50],[pose.neck,'turn',-60,60],[hp,'bend',-40,40],[hp,'tilt',-30,30]],()=>{
      applyPose();const r=hq().multiply(Qd);
      return (1-F0.clone().applyQuaternion(r).dot(t1))+.5*(1-U0.clone().applyQuaternion(r).dot(t2));
    });
  };
  const spine=()=>{
    ikSolve(IKD.chest,mid.clone().addScaledVector(dv(pp,nk),Ln.neck));
    fitTorso();
    if(has('head')){ikSolve(IKD.head,jpos('neck').addScaledVector(dv(nk,P('head')),Ln.head));fitHead()}
  };
  const seedArm=S=>{
    const s=S==='L'?1:-1,ku='shoulder'+S,p=pose[ku],e=pose['elbow'+S];
    const u=loc(ku,dv(P(ku),P('elbow'+S))),fd=loc(ku,dv(P('elbow'+S),P('wrist'+S)));
    p.swing=clamp(Math.asin(clamp(u.z,-1,1))/DEG,-60,175);
    p.raise=clamp(s*Math.atan2(u.x,-u.y)/DEG,-10,175);
    const w=fd.clone().applyQuaternion(rotQ(-p.swing*DEG,0,s*p.raise*DEG,'ZXY').invert());
    e.bend=clamp(Math.acos(clamp(-w.y,-1,1))/DEG,0,150);
    p.twist=clamp(-s*Math.atan2(w.x,w.z)/DEG,-80,90);
  };
  const seedLeg=S=>{
    const s=S==='L'?1:-1,kh='hip'+S,p=pose[kh],kn=pose['knee'+S];
    const u=loc(kh,dv(P(kh),P('knee'+S))),fd=loc(kh,dv(P('knee'+S),P('ankle'+S)));
    p.out=clamp(s*Math.asin(clamp(u.x,-1,1))/DEG,-25,50);
    p.swing=clamp(-Math.atan2(-u.z,-u.y)/DEG,-30,125);
    const w=fd.clone().applyQuaternion(rotQ(-p.swing*DEG,0,s*p.out*DEG,'XZY').invert());
    kn.bend=clamp(Math.acos(clamp(-w.y,-1,1))/DEG,0,150);
    p.twist=clamp(-s*Math.atan2(-w.x,-w.z)/DEG,-45,35);
  };
  spine();
  for(const S of ['L','R']){if(has('elbow'+S)&&has('wrist'+S))seedArm(S);seedLeg(S)}
  applyPose();
  for(let pass=0;pass<2;pass++){
    spine();
    for(const S of ['L','R']){
      const L=Ln[S],p=k=>P(k+S);
      if(has('elbow'+S))ikSolve(IKD['elbow'+S],jpos('shoulder'+S).addScaledVector(dv(p('shoulder'),p('elbow')),L.u));
      if(has('elbow'+S)&&has('wrist'+S))ikSolve(IKD['wrist'+S],jpos('elbow'+S).addScaledVector(dv(p('elbow'),p('wrist')),L.f));
      ikSolve(IKD['knee'+S],jpos('hip'+S).addScaledVector(dv(p('hip'),p('knee')),L.t));
      ikSolve(IKD['ankle'+S],jpos('knee'+S).addScaledVector(dv(p('knee'),p('ankle')),L.s));
    }
  }
  /* ---- hands & feet ----
     The limb solve above only places joints. Here the hand / foot frames are aimed too: forearm twist + wrist bend/tilt,
     finger curl and ankle flex/roll/twist. Rest poses differ between the BVH (A-pose) and the figure (arms hanging), so
     rotations cannot be copied; instead two vectors measured on the BVH hand/foot are mapped through the same body basis
     as everything else, and the joint's own DOFs are solved from them. Rigs without finger/toe joints simply skip this. */
  const jn=j=>j.name.toLowerCase().replace(/^.*[:|]/,''),Pj=j=>new V3().setFromMatrixPosition(W[j.idx]);
  const below=(j,r)=>{for(let o=j.par;o;o=o.par)if(o===r)return true;return false};
  const sub=(r,re)=>B.J.find(j=>below(j,r)&&re.test(jn(j))),kids=j=>B.J.filter(c=>c.par===j);
  const bw=v=>new V3(v.dot(ax),v.dot(ay),v.dot(az)).applyQuaternion(Q0);   // BVH-world vector -> figure world
  const basis=(p,q)=>{p=p.clone().normalize();q=q.clone().addScaledVector(p,-q.dot(p));if(q.lengthSq()<1e-9)return null;q.normalize();return new THREE.Matrix4().makeBasis(p,q,new V3().crossVectors(p,q))};
  // rotation, in `frame`'s space, taking the rest frame (e1 along the limb, e2 sideways) onto the BVH frame (aw, uw)
  const aimQ=(frame,aw,uw,e1,e2)=>{
    const inv=frame.clone().invert(),a=aw.clone().applyQuaternion(inv).normalize();
    const T=uw&&basis(a,uw.clone().applyQuaternion(inv)),Rr=basis(e1,e2);
    return T?new Q().setFromRotationMatrix(T.multiply(Rr.invert())):new Q().setFromUnitVectors(e1.clone().normalize(),a);
  };
  // Bounded best fit: find DOF values (degrees, inside their limits) whose rotation `build(x)` carries the rest frame (e1,e2)
  // closest to where `Rt` sends it. The limb's direction counts 3x the roll, so when a limit bites the hand still points the right way.
  const fitDOFs=(x0,lo,hi,build,Rt,e1,e2,rollW)=>{
    const E=basis(e1,e2),b1=new V3().setFromMatrixColumn(E,0),b2=new V3().setFromMatrixColumn(E,1);
    const t1=b1.clone().applyQuaternion(Rt),t2=b2.clone().applyQuaternion(Rt);
    const err=x=>{const q=build(x),a=Math.acos(clamp(b1.clone().applyQuaternion(q).dot(t1),-1,1)),r=Math.acos(clamp(b2.clone().applyQuaternion(q).dot(t2),-1,1));return 3*a*a+rollW*r*r};
    let x=x0.map((v,i)=>clamp(v,lo[i],hi[i])),e=err(x),st=15;
    while(st>.25){
      let moved=false;
      for(let i=0;i<x.length;i++)for(const dir of [-1,1]){
        const y=x.slice();y[i]=clamp(y[i]+dir*st,lo[i],hi[i]);if(y[i]===x[i])continue;
        const ey=err(y);if(ey<e-1e-9){x=y;e=ey;moved=true}
      }
      if(!moved)st/=2;
    }
    return x;
  };
  const angleAt=(a,b,c)=>{const u=Pj(b).sub(Pj(a)).normalize(),v=Pj(c).sub(Pj(b)).normalize();return Math.acos(clamp(u.dot(v),-1,1))};
  const FINGERS=[/index|finger2/,/middle|finger3/,/ring|finger4/,/pinky|little|finger5/];
  const hand=S=>{
    const wj=B.J[R['wrist'+S]],mid=sub(wj,/middle|finger3/),idx=sub(wj,/index|finger2/),pnk=sub(wj,/pinky|little|finger5/),tip=mid||idx;
    if(tip){
      const pe=pose['elbow'+S],de=JD['elbow'+S].dof.find(d=>d.key==='twist');
      pose['wrist'+S].bend=pose['wrist'+S].tilt=pe.twist=0;applyPose();   // hand at its neutral frame; the elbow's own rotation is just its bend
      const fe=jointFrame('elbow'+S,new Q());
      // The figure's hand frame is "fingers down, thumb forward". A scanned/game rig's real hand is built slightly differently
      // (e.g. its knuckle line sits ~20° off), so measure that rig's own neutral hand and aim *that* at the BVH hand.
      let e1=new V3(0,-1,0),e2=new V3(0,0,1);
      const wb=opts.mode==='human'&&HUM.map['wrist'+S]&&HUM.map['wrist'+S][0].bone;
      if(wb){
        const bn=re=>{let f=null;wb.traverse(o=>{if(!f&&o!==wb&&o.isBone&&re.test(o.name.toLowerCase()))f=o});return f},at=o=>o.getWorldPosition(new V3());
        const m=bn(/middle/),i=bn(/index/),k=bn(/pinky|little/);
        if(m&&i&&k){const inv=fe.clone().multiply(dq['elbow'+S]).invert(),w=at(wb);e1=at(m).sub(w).applyQuaternion(inv);e2=at(i).sub(at(k)).applyQuaternion(inv)}
      }
      const Rt=aimQ(fe,bw(Pj(tip).sub(P('wrist'+S))),idx&&pnk?bw(Pj(idx).sub(Pj(pnk))):null,e1,e2);
      // unknowns: forearm twist (elbow), wrist bend (z) and wrist tilt (x). Start from the exact YZX solution, then fit inside the limits.
      const eu=new THREE.Euler().setFromQuaternion(dq['elbow'+S].clone().invert().multiply(Rt),'YZX');
      const wd=JD['wrist'+S].dof,dz=wd.find(d=>d.axis==='z'),dx=wd.find(d=>d.axis==='x'),qe=dq['elbow'+S].clone(),E=new THREE.Euler(0,0,0,'ZXY'),qy=new Q(),qw=new Q();
      const build=v=>{qy.setFromAxisAngle(new V3(0,1,0),de.sign*v[0]*DEG);E.set(dx.sign*v[2]*DEG,0,dz.sign*v[1]*DEG);return qe.clone().multiply(qy).multiply(qw.setFromEuler(E))};
      const v=fitDOFs([eu.y/DEG/de.sign,eu.z/DEG/dz.sign,eu.x/DEG/dx.sign],[de.min,dz.min,dx.min],[de.max,dz.max,dx.max],build,Rt,e1,e2,idx&&pnk?1:0);
      pe.twist=v[0];pose['wrist'+S][dz.key]=v[1];pose['wrist'+S][dx.key]=v[2];
    }
    // finger curl: how far the finger joints are bent, as a share of the figure's full fist (80° + 95°)
    const bends=[];
    for(const re of FINGERS){
      const f1=sub(wj,re),f2=f1&&kids(f1)[0],f3=f2&&kids(f2)[0];
      if(f1&&f1.par&&f2)bends.push(angleAt(f1.par,f1,f2)+(f3?angleAt(f1,f2,f3):0));
    }
    if(bends.length)pose['wrist'+S].curl=clamp(bends.reduce((s,x)=>s+x,0)/bends.length/(175*DEG)*100,0,100);
  };
  // The figure's flat foot is level, but a flat BVH foot's ankle->toe line slopes down, so the foot is aimed
  // *relative to the BVH's own rest pose* (assumed flat) rather than absolutely.
  const RP=new Map();for(const j of B.J)RP.set(j,(j.par?RP.get(j.par).clone():new V3()).add(new V3(...j.off)));
  const rp=k=>RP.get(B.J[R[k]]);
  const rax=rp('hipL').clone().sub(rp('hipR')).normalize(),ray=rp('neck').clone().sub(rp('hipL').clone().add(rp('hipR')).multiplyScalar(.5));
  ray.addScaledVector(rax,-ray.dot(rax)).normalize();const raz=new V3().crossVectors(rax,ray);
  const bwRest=v=>new V3(v.dot(rax),v.dot(ray),v.dot(raz)).applyQuaternion(Q0);
  const foot=S=>{
    const fj=B.J[R['ankle'+S]],toes=kids(fj).filter(j=>/toe/.test(jn(j)));
    if(!toes.length)return;
    const left=new V3(1,0,0).applyQuaternion(Q0);
    // forward (ankle -> toe centre) and, when there are several toes, up (= forward x sideways-to-the-left)
    const frame=(pos,map)=>{
      const c=toes.reduce((s,j)=>s.add(pos(j)),new V3()).multiplyScalar(1/toes.length),f=map(c.sub(pos(fj)));
      if(toes.length<2)return {f,u:null};
      let best=0,s=null;
      for(const a of toes)for(const b of toes){const d=pos(a).sub(pos(b)),l=d.lengthSq();if(l>best){best=l;s=d}}
      const side=map(s);if(side.dot(left)<0)side.negate();
      return {f,u:new V3().crossVectors(f,side)};
    };
    const now=frame(Pj,bw),rest=frame(j=>RP.get(j).clone(),bwRest);   // clone: the frame maths subtracts in place
    const T=now.u&&rest.u&&basis(now.f,now.u),Rr=T&&basis(rest.f,rest.u);
    const delta=T?new Q().setFromRotationMatrix(T.multiply(Rr.invert())):new Q().setFromUnitVectors(rest.f.normalize(),now.f.normalize());   // rest foot -> posed foot, in world space
    const Rt=jointFrame('ankle'+S,new Q()).invert().multiply(delta).multiply(Q0);   // the level foot is aligned with the figure; express the turned foot in the shin's frame
    const jd=JD['ankle'+S],ds=jd.dof.filter(d=>d.axis!=='custom'),E=new THREE.Euler(0,0,0,jd.order);
    const build=v=>{const a={x:0,y:0,z:0};ds.forEach((d,i)=>a[d.axis]+=d.sign*v[i]*DEG);return new Q().setFromEuler(E.set(a.x,a.y,a.z))};
    const eu=new THREE.Euler().setFromQuaternion(Rt,jd.order),ev={x:eu.x,y:eu.y,z:eu.z};
    const v=fitDOFs(ds.map(d=>ev[d.axis]/DEG/d.sign),ds.map(d=>d.min),ds.map(d=>d.max),build,Rt,new V3(0,0,1),new V3(0,1,0),now.u?1:0);
    ds.forEach((d,i)=>pose['ankle'+S][d.key]=v[i]);
  };
  for(const S of ['L','R']){if(has('wrist'+S))hand(S);if(has('ankle'+S))foot(S)}
  applyPose();
  opts.mirror=mm;
  syncUI();applyAll();save();commit();
}
function bvhLoad(txt,name){
  let B;try{B=parseBVH(txt)}catch(e){libNote('Could not read that BVH ('+e.message+').');return}
  const R=bvhRoles(B),miss=['pelvis','neck','hipL','hipR','kneeL','kneeR','ankleL','ankleR','shoulderL','shoulderR'].filter(k=>R[k]===undefined);
  if(miss.length){libNote('Skeleton not recognised. Missing: '+miss.join(', ')+'.');return}
  console.log('[FORM] BVH roles:',Object.fromEntries(Object.entries(R).map(([k,i])=>[k,B.J[i].name])));
  if(!rigReady()){libNote('Load a model with a working rig first.');return}
  bvh={B,R,name,f:0};
  const box=$('#bvhBox');box.innerHTML='';
  if(B.N>1)slider(box,{label:'Mocap frame (of '+B.N+')',min:0,max:B.N-1,step:1,value:0,def:0,lo:'start',hi:'end',onInput:v=>{bvh.f=v},onChange:()=>bvhApply(bvh.f)});
  const b=document.createElement('button');b.textContent='Save this pose to library';
  b.onclick=()=>{lib.push({name:name+(B.N>1?' #'+bvh.f:''),pose:poseCopy()});saveLib();renderLib()};
  box.appendChild(b);
  bvhApply(0);libNote(B.N>1?'Loaded. Move the frame slider and release to apply.':'Loaded.');
}
renderLib();
/* ===== v7: Thai, projects, body configs, persistent history ===== */
const store=(k,d)=>{try{return JSON.parse(localStorage.getItem(k)||'null')??d}catch(e){return d}};
const prjNote=t=>{$('#prjStat').textContent=t};
const put=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){prjNote('Browser storage is full. Download the file instead.');return false}};
const clone=o=>JSON.parse(JSON.stringify(o));
let prjs=store('cb-projects',[]),bods=store('cb-bodies',[]);

/* props <-> data */
const propsState=()=>props.map(g=>({n:g.userData.prop,p:g.position.toArray().map(v=>+v.toFixed(4)),q:g.quaternion.toArray().slice(0,4).map(v=>+v.toFixed(5)),s:g.scale.toArray().map(v=>+v.toFixed(4))}));
function restoreProps(list){
  props.slice().forEach(rmProp);gz.prop=null;
  for(const e of list||[]){if(!PROPS[e.n])continue;addProp(e.n);const g=gz.prop;g.position.fromArray(e.p);g.quaternion.fromArray(e.q);g.scale.fromArray(e.s)}
  gz.prop=null;gizmoSet();propUI();
}

/* body config */
const bodyState=name=>clone({format:'cuteboii-body',v:1,name,saved:Date.now(),mode:opts.mode,body,hm,hx});
function applyBody(o){
  const keep=pose,r=rootState();
  loadState({body:o.body,hm:o.hm,hx:o.hx});pose=keep;setRoot(r);
  if(o.mode&&o.mode!==opts.mode)setMode(o.mode==='human'?'human':'man');
  syncUI();applyAll();save();commit();commitGuard();
}

/* project */
const projState=name=>clone({format:'cuteboii-project',v:1,name,saved:Date.now(),mode:opts.mode,body,hm,hx,pose,root:rootState(),props:propsState(),
  cam:{p:camera.position.toArray(),t:controls.target.toArray()},look:{shading:opts.shading,bg:opts.bg}});
function openProject(o){
  const m=o.mode==='human'?'human':'man';if(m!==opts.mode)setMode(m);
  loadState(o);restoreProps(o.props);
  if(o.look){if(o.look.shading){opts.shading=o.look.shading;mats=buildMats(opts.shading);$('#shading').value=opts.shading}
             if(o.look.bg){opts.bg=o.look.bg;$('#bg').value=opts.bg;setBg(opts.bg)}}
  if(o.cam&&o.cam.p&&o.cam.t){camera.position.fromArray(o.cam.p);controls.target.fromArray(o.cam.t);controls.update()}
  syncUI();applyAll();refreshMats();save();commit();commitGuard();
}
function openObj(o){
  if(o.format==='cuteboii-project'){openProject(o);prjNote('Project opened: '+(o.name||''))}
  else if(o.format==='cuteboii-body'){applyBody(o);prjNote('Body config applied: '+(o.name||''))}
}
function renderList(box,arr,key,onOpen){
  box.innerHTML='';
  arr.forEach((e,i)=>{
    const r=document.createElement('div'),a=document.createElement('button'),x=document.createElement('button');r.className='li';
    a.textContent=e.name+' · '+new Date(e.saved||0).toLocaleDateString();a.onclick=()=>onOpen(e);
    x.textContent='×';x.onclick=()=>{arr.splice(i,1);put(key,arr);renderList(box,arr,key,onOpen)};
    r.append(a,x);box.appendChild(r);
  });
  if(!arr.length)box.innerHTML='<p class="note">Nothing saved yet.</p>';
}
const renderPrj=()=>renderList($('#prjList'),prjs,'cb-projects',openObj);
const renderBod=()=>renderList($('#bodyList'),bods,'cb-bodies',openObj);
const nameOf=(id,d)=>($(id).value||'').trim().slice(0,60)||d+' '+new Date().toLocaleString();
$('#prjSave').onclick=()=>{const n=nameOf('#prjName','Project');const i=prjs.findIndex(p=>p.name===n),p=projState(n);if(i>=0)prjs[i]=p;else prjs.unshift(p);put('cb-projects',prjs);renderPrj();prjNote('Saved.')};
$('#prjDl').onclick=()=>dlJSON(projState(nameOf('#prjName','Project')),'cuteboii-project.json');
$('#bodySave').onclick=()=>{const n=nameOf('#bodyName','Body');const i=bods.findIndex(p=>p.name===n),b=bodyState(n);if(i>=0)bods[i]=b;else bods.unshift(b);put('cb-bodies',bods);renderBod();prjNote('Saved.')};
$('#bodyDl').onclick=()=>dlJSON(bodyState(nameOf('#bodyName','Body')),'cuteboii-body.json');
$('#prjOpen').onclick=()=>$('#prjFileIn').click();
$('#prjFileIn').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(f)await ingest(await f.text(),f.name)};
renderPrj();renderBod();

/* persistent history + autosaved props */
{
  const s=store('cb-history',null);
  if(s&&Array.isArray(s.h)&&s.h.length){hist.length=0;hist.push(...s.h);hi=Math.min(Math.max(0,s.i),hist.length-1);commit()}
  restoreProps(store('cb-props',[]));
  let sig='';
  setInterval(()=>{
    const ps=propsState(),k=hist.length+':'+hi+':'+hist[hi]?.length+':'+JSON.stringify(ps);if(k===sig)return;sig=k;
    const cut=hist.slice(-40),offset=hist.length-cut.length;
    put('cb-history',{i:Math.max(0,hi-offset),h:cut});put('cb-props',ps);
  },2000);
  $('#histClear').onclick=()=>{const cur=hist[hi];hist.length=0;hist.push(cur);hi=0;put('cb-history',{i:0,h:[cur]});prjNote('History cleared.')};
}

let lang='en';const EN=new WeakMap(),OUT=new WeakMap();
function trNode(n){
  if(OUT.get(n)===n.nodeValue)return;
  if(n.parentElement&&n.parentElement.closest('.li'))return;
  EN.set(n,n.nodeValue);OUT.delete(n);
  if(lang!=='th')return;
  const v=tr(n.nodeValue);if(v!==n.nodeValue){n.nodeValue=v;OUT.set(n,v)}
}
const textWalker=root=>document.createTreeWalker(root,NodeFilter.SHOW_TEXT,{acceptNode:n=>/^(SCRIPT|STYLE)$/.test(n.parentNode.nodeName)?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT});
function walk(root){const w=textWalker(root);let n;while(n=w.nextNode())trNode(n)}
function trAttrs(){
  for(const el of document.querySelectorAll('[placeholder],[title]')){
    for(const attr of ['placeholder','title']){
      if(!el.hasAttribute(attr))continue;
      const dk=attr==='placeholder'?'enph':'entitle';
      if(el.dataset[dk]===undefined)el.dataset[dk]=el.getAttribute(attr);
      const source=el.dataset[dk],value=lang==='th'?tr(source):source;
      if(el.getAttribute(attr)!==value)el.setAttribute(attr,value);
    }
  }
}
function setLang(l){
  lang=l;try{localStorage.setItem('cb-lang',l)}catch(e){}
  $('#lang').value=l;document.documentElement.lang=l;
  if(l==='en'){const w=textWalker(document.body);let n;while(n=w.nextNode())if(OUT.has(n)&&OUT.get(n)===n.nodeValue){n.nodeValue=EN.get(n);OUT.delete(n)}}
  else walk(document.body);
  trAttrs();
  if(typeof updateWelcomeCopy==='function')updateWelcomeCopy(l);
}
$('#lang').onchange=e=>setLang(e.target.value);
new MutationObserver(ms=>{for(const m of ms){
  if(m.type==='characterData')trNode(m.target);
  else m.addedNodes.forEach(a=>a.nodeType===3?trNode(a):a.nodeType===1&&walk(a));
}}).observe(document.body,{childList:true,subtree:true,characterData:true});
const updateWelcomeCopy=initWelcome($);
{let l=null;try{l=localStorage.getItem('cb-lang')}catch(e){}setLang(l||(/^th/i.test(navigator.language||'')?'th':'en'))}
