import struct,json,numpy as np,sys,glob,os
def rglb(p):
  b=open(p,'rb').read();jl=struct.unpack('<I',b[12:16])[0];g=json.loads(b[20:20+jl]);bin_=b[20+jl+8:]
  def acc(i):
    a=g['accessors'][i];v=g['bufferViews'][a['bufferView']];dt={5126:np.float32,5125:np.uint32,5123:np.uint16}[a['componentType']]
    n={'SCALAR':1,'VEC3':3,'VEC4':4}[a['type']];o=v.get('byteOffset',0)+a.get('byteOffset',0)
    return np.frombuffer(bin_,dt,a['count']*n,o).reshape(a['count'],n) if n>1 else np.frombuffer(bin_,dt,a['count'],o)
  pr=g['meshes'][0]['primitives'][0];return acc(pr['attributes']['POSITION']).astype(np.float64),acc(pr['indices']).reshape(-1,3).astype(np.int64)
def tri_stats(P,F):
  e=[np.linalg.norm(P[F[:,(k+1)%3]]-P[F[:,k]],axis=1) for k in range(3)];n=np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]])
  return np.stack(e,1),n
for m in sys.argv[1:]:
  R,F=rglb(f'm{m}_rest.glb');er,nr=tri_stats(R,F);ar=np.linalg.norm(nr,axis=1)
  # vertex normals at rest -> detect flips as triangles whose normal turned against BOTH neighbours' average (local fold)
  out=[]
  for f in sorted(glob.glob(f'm{m}_*.glb')):
    name=os.path.basename(f)[len(f'm{m}_'):-4]
    if name=='rest':continue
    P,F2=rglb(f);assert (F2==F).all()
    ep,np_=tri_stats(P,F);ap=np.linalg.norm(np_,axis=1);s=ep/np.maximum(er,1e-9)
    crushed=((ap/np.maximum(ar,1e-12))<.1).sum()
    # fold: adjacent triangle normals more than 120 deg apart, that were under 60 deg apart at rest
    E={};fold=0
    un=np_/np.maximum(ap[:,None],1e-12);ur=nr/np.maximum(ar[:,None],1e-12)
    for t,(a,b,c) in enumerate(F):
      for e in ((a,b),(b,c),(c,a)):
        k=(min(e),max(e))
        if k in E:
          o=E[k]
          if un[t]@un[o]<-.5 and ur[t]@ur[o]>.5:fold+=1
        else:E[k]=t
    out.append(f'{name}: max stretch {s.max():.2f}x, edges>2x {int((s>2).sum())}, edges<0.4x {int((s<.4).sum())}, crushed tris {crushed}, folds {fold}')
  print(f'mode {m}:\n  '+'\n  '.join(out))
