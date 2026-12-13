# build_sculpt.py OBJ OUTMETA TAG : match a re-sculpted head+neck to export v2, untilt, write sculpt into a copy of meta.json
import sys,numpy as np,json,collections
from scipy.spatial import cKDTree
from rdlib import rd,HEADS
src,out,tag=sys.argv[1:4]
A,FA=rd(f'{HEADS}/export/anny_head_neck_v2.obj');B0,FB=rd(src)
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
la,lb=np.array(loops(FA)[0]),np.array(loops(FB)[0])
best=min(range(len(la)),key=lambda s:np.linalg.norm(A[la]-B0[np.roll(lb,-s)],axis=1).sum())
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
B=B0[M];cx=A.mean(0);cy=B.mean(0);H=(A-cx).T@(B-cy);U,S,Vt=np.linalg.svd(H);d=np.sign(np.linalg.det(Vt.T@U.T));R=Vt.T@np.diag([1,1,d])@U.T;t=cy-R@cx
from scipy.spatial.transform import Rotation
print(tag,'tilt removed (deg xyz)',Rotation.from_matrix(R).as_euler('xyz',degrees=True).round(2),'shift',t.round(4))
Bal=(B-t)@R;np.save(f'B_aligned_{tag}.npy',Bal)
z=np.load('headexport_v2.npz');u=z['u'];off=z['off'];cut=float(z['cut'])
rb=json.load(open('exp_base.json'));P=np.array(rb['P']).reshape(-1,3);I=np.array(rb['I']).reshape(-1,3)
T=Bal+off;D=T-P[u];np.save(f'T_{tag}.npy',T)
meta=json.load(open('sandbox/meta.json'));lm=meta['face']['lm']
eL=P[lm['eL']].mean(0);eR=P[lm['eR']].mean(0);C=P[lm['chin']];E=(eL+eR)/2
ex=eR-eL;sx=np.linalg.norm(ex);ex/=sx;ey=E-C;ey-=ex*(ey@ex);sy=np.linalg.norm(E-C);ey/=np.linalg.norm(ey);ez=-np.cross(ex,ey);sz=(sx+sy)/2
E_=collections.Counter()
for a,b,c in FA:
  for e in ((a,b),(b,c),(c,a)):E_[tuple(sorted(e))]+=1
bv=np.unique([x for e,n in E_.items() if n==1 for x in e])
n=len(P);Dall=np.zeros((n,3));Dall[u]=D;inh=np.zeros(n,bool);inh[u]=True
cand=np.where((~inh)&(P[:,1]>cut-.06))[0];dd,jj=cKDTree(P[u[bv]]).query(P[cand]);ok=dd<.06;cand=cand[ok];jj=jj[ok]
q=np.clip((cut-P[cand,1])/.05,0,1);Dall[cand]=D[bv][jj]*(1-q*q*(3-2*q))[:,None]
nb=[[] for _ in range(n)]
for a,b,c in I:nb[a]+=[b,c];nb[b]+=[a,c];nb[c]+=[a,b]
band=np.array([v for v in np.where(np.abs(P[:,1]-cut)<.02)[0] if nb[v]])
for it in range(60):Dall[band]=np.array([Dall[nb[v]].mean(0) for v in band])
k=np.where(np.linalg.norm(Dall,axis=1)>1e-6)[0];loc=np.stack([Dall[k]@ex/sx,Dall[k]@ey/sy,Dall[k]@ez/sz],1)
meta['face']['sculpt']={'i':k.tolist(),'d':np.round(loc*1e5).astype(int).ravel().tolist()}
json.dump(meta,open(out,'w'),separators=(',',':'))
dr=np.linalg.norm(Bal[bv]-A[bv],axis=1);print(tag,'neck ring gap after untilt: mean %.4f max %.4f'%(dr.mean(),dr.max()))
