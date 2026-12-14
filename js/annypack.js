/* Loads the packed Anny data made by pipeline/pack.py: manifest.json -> body + meta (gzip, hashed names). */
const TA={u8:Uint8Array,i8:Int8Array,u16:Uint16Array,i16:Int16Array,u32:Uint32Array,i32:Int32Array,f32:Float32Array,f64:Float64Array};
async function gunzipURL(url,onBytes){
  const r=await fetch(url);if(!r.ok)throw new Error(`${url}: HTTP ${r.status}`);
  const rd=r.body.getReader(),parts=[];let got=0;
  for(;;){const {done,value}=await rd.read();if(done)break;parts.push(value);got+=value.length;onBytes&&onBytes(got)}
  const b=new Blob(parts),m=new Uint8Array(await b.slice(0,2).arrayBuffer());
  if(m[0]!==0x1f||m[1]!==0x8b)return b.arrayBuffer();   // a server already undid the gzip
  return new Response(b.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
export function unpackMeta(ab){
  const n=new DataView(ab).getUint32(0,true),hdr=JSON.parse(new TextDecoder().decode(new Uint8Array(ab,4,n))),base=Math.ceil((4+n)/8)*8;
  const rev=v=>{
    if(Array.isArray(v))return v.map(rev);
    if(v&&typeof v==='object'){if(v.$b){const [t,o,c]=v.$b;return new TA[t](ab,base+o,c)}for(const k in v)v[k]=rev(v[k]);return v}
    return v;
  };
  return rev(hdr);
}
export async function loadAnnyPack(dir,onBytes){
  const man=await (await fetch(dir+'manifest.json',{cache:'no-cache'})).json();
  let a=0,b=0;const tick=()=>onBytes&&onBytes(a+b);
  const [buf,mb]=await Promise.all([gunzipURL(dir+man.body,g=>{a=g;tick()}),gunzipURL(dir+man.meta,g=>{b=g;tick()})]);
  return {meta:unpackMeta(mb),buf,manifest:man};
}
