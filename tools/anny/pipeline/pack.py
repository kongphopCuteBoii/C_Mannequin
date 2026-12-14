# pack.py SANDBOX_DIR RIG_NPZ OUT_DIR
# Packs the sandbox body data for the web:
#   body.<hash>.bin.gz  : the body blob (plain gzip, no base64)
#   meta.<hash>.bin.gz  : [u32 json length][json][pad to 8][typed arrays]; every big number list in meta.json becomes
#                         {"$b":[dtype, byteOffset, count]} pointing into the array area. Integers use the smallest exact type,
#                         decimals stay float64, so the unpacked values are identical to meta.json.
#   manifest.json       : {"v":1, "body":..., "meta":...}  (the only file fetched without the cache)
# Also adds meta.pose (game-engine rig for posing, from spike/rig_reg.py) and drops the unused head candidates.
import sys,os,json,gzip,base64,hashlib,struct,numpy as np
src,rig,out=sys.argv[1:4];os.makedirs(out,exist_ok=True)
meta=json.load(open(os.path.join(src,'meta.json')))
body=gzip.decompress(base64.b64decode(open(os.path.join(src,'body.txt'),'rb').read()))

# per-mode heads (sculptM) cover every mode; the two earlier candidates are only test fallbacks
for k in ('sculpt','sculpt1'):meta['face'].pop(k,None)

z=np.load(rig)
nb=len(z['labels']);w=z['vbw'];w=w/np.maximum(w.sum(1,keepdims=True),1e-12)
meta['pose']={'rig':'game_engine','labels':[str(s) for s in z['labels']],'parents':[int(p) for p in z['parents']],
  'vbi':z['vbi'].astype(np.uint8).ravel().tolist(),'vbw':np.round(w*65535).astype(np.uint16).ravel().tolist(),'vbk':int(z['vbi'].shape[1]),
  'ridx':z['ridx'].astype(np.uint16).ravel().tolist(),'rw':z['rw'].astype(np.float32).ravel().tolist(),'rk':int(z['ridx'].shape[1])}
F32=set(['pose.rw'])

INT=[(np.uint8,0,255),(np.int8,-128,127),(np.uint16,0,65535),(np.int16,-32768,32767),(np.uint32,0,2**32-1),(np.int32,-2**31,2**31-1)]
NAME={np.uint8:'u8',np.int8:'i8',np.uint16:'u16',np.int16:'i16',np.uint32:'u32',np.int32:'i32',np.float32:'f32',np.float64:'f64'}
chunks=[];off=0;stats={}
def put(path,v):
  global off
  A=np.array(v)
  if A.dtype.kind in 'iu' or (A.dtype.kind=='f' and np.all(A==np.round(A)) and path not in F32 and np.abs(A).max()<2**31):
    lo,hi=A.min(),A.max();T=next(t for t,a,b in INT if lo>=a and hi<=b);A=A.astype(T)
  else:A=A.astype(np.float32 if path in F32 else np.float64)
  pad=(-off)%8;chunks.append(b'\0'*pad);off+=pad;b=A.tobytes();chunks.append(b);o=off;off+=len(b)
  stats[path]=(NAME[A.dtype.type],len(b));return {'$b':[NAME[A.dtype.type],o,int(A.size)]}
def walk(v,path):
  if isinstance(v,dict):return {k:walk(x,f'{path}.{k}' if path else k) for k,x in v.items()}
  if isinstance(v,list) and len(v)>64 and all(isinstance(x,(int,float)) and not isinstance(x,bool) for x in v):return put(path,v)
  if isinstance(v,list):return [walk(x,f'{path}[{i}]') for i,x in enumerate(v)]
  return v
hdr=json.dumps(walk(meta,''),separators=(',',':')).encode()
head=struct.pack('<I',len(hdr))+hdr;head+=b'\0'*((-len(head))%8)
metabin=head+b''.join(chunks)

def emit(name,data):
  gz=gzip.compress(data,9,mtime=0);h=hashlib.sha256(gz).hexdigest()[:10];fn=f'{name}.{h}.bin.gz'
  open(os.path.join(out,fn),'wb').write(gz);return fn,len(gz)
bfn,bs=emit('body',body);mfn,ms=emit('meta',metabin)
json.dump({'v':1,'body':bfn,'meta':mfn},open(os.path.join(out,'manifest.json'),'w'))
print(f'body {bs/1e6:.2f} MB  meta {ms/1e6:.2f} MB  total {(bs+ms)/1e6:.2f} MB  (json header {len(hdr)/1e3:.0f} kB, {len(stats)} typed arrays)')
