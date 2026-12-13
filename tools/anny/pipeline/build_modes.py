# build_modes.py OUTMETA ZONE MODES  (live: ZONE=.035 MODES=0,2,3,4,5,6). Run from a folder holding expb_*.json / expm_*.json (tests/t_expbm.js, t_expm.js) and sandbox/meta.json
# per-mode user heads -> meta.face.sculptM[mode]
import sys,numpy as np,json,collections,glob
from scipy.spatial import cKDTree
from rdlib import rd,HEADS
out=sys.argv[1];RAD=.06;RZ=float(sys.argv[2]);MODES=[int(x) for x in sys.argv[3].split(',')]
names={0:'full',2:'2h',3:'3h',4:'4h',5:'5h',6:'6h'}
def loops(F):
  D={}
  for f in F:
    for k in range(3):D[(f[k],f[(k+1)%3])]=1
  nxt={a:b for (a,b) in D if (b,a) not in D};L=[];seen=set()
  for s in nxt:
    if s in seen:continue
    l=[s];seen.add(s);v=nxt[s]
    while v!=s:l.append(v);seen.add(v);v=nxt[v]
    L.append(l)
  return L
def match(A,FA,B0,FB):
  LA,LB=loops(FA),loops(FB);assert len(LA)==1 and len(LB)==1,(len(LA),len(LB))
  la,lb=np.array(LA[0]),np.array(LB[0])
  # tolerate tilt/shift: compare centred rings
  ca,cb=A[la]-A[la].mean(0),B0[lb]-B0[lb].mean(0)
  best=min(range(len(la)),key=lambda s:np.linalg.norm(ca-cb[np.roll(np.arange(len(lb)),-s)],axis=1).sum())
  M=-np.ones(len(A),int);M[la]=np.roll(lb,-best);DB={}
  for f in FB:
    for k in range(3):DB[(f[k],f[(k+1)%3])]=f[(k+2)%3]
  ch=True
  while ch:
    ch=False
    for f in FA:
      for k in range(3):
        a1,a2,a3=f[k],f[(k+1)%3],f[(k+2)%3]
        if M[a1]>=0 and M[a2]>=0 and M[a3]<0:
          b=DB.get((M[a1],M[a2]))
          if b is not None:M[a3]=b;ch=True
  assert (M>=0).all() and len(np.unique(M))==len(A),'match failed'
  fa=set(tuple(sorted(M[f])) for f in FA);fb=set(tuple(sorted(f)) for f in FB);assert fa==fb,'faces differ'
  return B0[M]
z=np.load('headexport_v2.npz');u=z['u']
meta=json.load(open('sandbox/meta.json'));lm=meta['face']['lm'];SM={}
from scipy.spatial.transform import Rotation
for m,nm in names.items():
  A,FA=rd(f'{HEADS}/export/by_mode/head_neck_{nm}.obj');B0,FB=rd(f'{HEADS}/user/head_neck_{nm}.obj')
  B=match(A,FA,B0,FB)
  cx=A.mean(0);cy=B.mean(0);H=(A-cx).T@(B-cy);U,S,Vt=np.linalg.svd(H);d=np.sign(np.linalg.det(Vt.T@U.T));R=Vt.T@np.diag([1,1,d])@U.T;t=cy-R@cx
  Bal=B.copy();scl=np.sqrt(((B-cy)**2).sum()/((A-cx)**2).sum())
  live=np.array(json.load(open(f'expm_{m}.json'))['P']).reshape(-1,3)[u];off=(live-A).mean(0);res=np.abs(live-A-off).max()
  rb=json.load(open(f'expb_{m}.json'));P=np.array(rb['P']).reshape(-1,3);I=np.array(rb['I']).reshape(-1,3)
  T=Bal+off;D=T-P[u];np.save(f'T_m{m}.npy',T)
  cut=P[u][np.unique(np.array(loops(FA)[0])),1].mean()  # this mode's cut height
  eL=P[lm['eL']].mean(0);eR=P[lm['eR']].mean(0);C=P[lm['chin']];E=(eL+eR)/2
  ex=eR-eL;sx=np.linalg.norm(ex);ex/=sx;ey=E-C;ey-=ex*(ey@ex);sy=np.linalg.norm(E-C);ey/=np.linalg.norm(ey);ez=-np.cross(ex,ey);sz=(sx+sy)/2
  E_=collections.Counter()
  for a,b,c in FA:
    for e in ((a,b),(b,c),(c,a)):E_[tuple(sorted(e))]+=1
  bv=np.unique([x for e,n in E_.items() if n==1 for x in e])
  n=len(P);Dall=np.zeros((n,3));Dall[u]=D;inh=np.zeros(n,bool);inh[u]=True
  import scipy.sparse as sp,scipy.sparse.linalg as sl
  e=np.concatenate([I[:,[0,1]],I[:,[1,2]],I[:,[2,0]]]);e=np.concatenate([e,e[:,::-1]])
  W=sp.coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),shape=(n,n)).tocsr();W.data[:]=1
  deg=np.asarray(W.sum(1)).ravel();has=deg>0;Dinv=sp.diags(np.where(has,1/np.maximum(deg,1),0))
  L=sp.eye(n)-Dinv@W;L=L[has]  # uniform Laplacian rows for connected verts
  dd,_=cKDTree(P[u[bv]]).query(P);free=(~inh)&has&(dd<RAD)&(P[:,1]<cut+.01);free[u[bv]]=True
  Q=(L.T@L).tocsr();F=np.where(free)[0];K=np.where(~free)[0]
  rhs=-(Q[F][:,K]@Dall[K]);Dall[F]=np.stack([sl.spsolve(Q[F][:,F].tocsc(),rhs[:,c]) for c in range(3)],1)
  mv=np.linalg.norm(Dall[u[bv]]-D[bv],axis=1);print(nm,'free body verts',len(F),'cut-ring move mean %.2f max %.2f mm'%(mv.mean()*1e3,mv.max()*1e3))
  if m in MODES:
    X=P+Dall;dz,_=cKDTree(X[u[bv]]).query(X);Z=(~inh)&has&(dz<RZ);Z[u[bv]]=True
    F2=np.where(Z)[0];K2=np.where(~Z)[0];rhs=-(Q[F2][:,K2]@X[K2])
    X[F2]=np.stack([sl.spsolve(Q[F2][:,F2].tocsc(),rhs[:,c]) for c in range(3)],1);Dall=X-P
    mv=np.linalg.norm(Dall[u[bv]]-D[bv],axis=1);print(nm,'thin-plate verts',len(F2),'ring move max %.2f mm'%(mv.max()*1e3))
  k=np.where(np.linalg.norm(Dall,axis=1)>1e-6)[0];loc=np.stack([Dall[k]@ex/sx,Dall[k]@ey/sy,Dall[k]@ez/sz],1)
  SM[str(m)]={'i':k.tolist(),'d':np.round(loc*1e5).astype(int).ravel().tolist()}
  dr=np.linalg.norm(D[bv],axis=1)
  print(nm,'tilt',Rotation.from_matrix(R).as_euler('xyz',degrees=True).round(2),'scale %.3f'%scl,'exportres %.1e'%res,'ring gap mean %.4f max %.4f'%(dr.mean(),dr.max()),'maxdelta %.4f'%np.linalg.norm(D,axis=1).max())
meta['face']['sculptM']=SM
json.dump(meta,open(out,'w'),separators=(',',':'))
