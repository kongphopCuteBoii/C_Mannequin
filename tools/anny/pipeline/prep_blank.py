import json,numpy as np,torch,anny,warnings,os;warnings.filterwarnings('ignore')
from anny.face_segmentation import get_face_segmentation_mask
from collections import defaultdict
m=anny.Anny(local_changes="all",phenotypes="all");F=m.faces.numpy();LL=m.local_change_labels;PL=m.phenotype_labels;BL=list(m.bone_labels);PA=list(m.bone_parents);NV=13718
sf=lambda l:get_face_segmentation_mask(m,[l]).numpy().astype(bool)
drop=np.zeros(len(F),bool)
for l in ['eye_back.L','eye_back.R','eye_front.L','eye_front.R','eye_cavity.L','eye_cavity.R','mouth_cavity','tongue']:drop|=sf(l)
p=torch.full((len(PL),),.5,dtype=torch.float64);p[PL.index('age')]=.78
with torch.no_grad():o=m.get_rest_model(m._get_phenotype_blendshape_coefficients(p[None],torch.zeros(1,len(LL),dtype=torch.float64),torch.zeros(1,0,dtype=torch.float64)))
v=o['rest_vertices'][0].numpy();hb=o['rest_bone_heads'][0].numpy()
K=F[~drop]
# boundary loops of the kept mesh
cnt=defaultdict(int)
for t in K:
  for k in range(3):a,b=t[k],t[(k+1)%3];cnt[(min(a,b),max(a,b))]+=1
nxt={}
for t in K:
  for k in range(3):
    a,b=t[k],t[(k+1)%3]
    if cnt[(min(a,b),max(a,b))]==1:nxt[b]=a      # walk opposite to the face's own direction: cap faces then follow the loop order
loops=[];seen=set()
for s in list(nxt):
  if s in seen:continue
  L=[s];seen.add(s);c=nxt[s]
  while c!=s and c not in seen:L.append(c);seen.add(c);c=nxt.get(c)
  if c==s:loops.append(L)
eL=hb[BL.index('eye.L')];ex,ey,ez=abs(eL[0]),eL[1],eL[2]
def onface(L):q=v[L].mean(0);return q[1]<ey+.03 and ez-.13<q[2]<ez+.03 and abs(q[0])<ex+.03
loops=[L for L in loops if onface(L)]
print('face openings',len(loops),[len(L) for L in loops])
def earclip(L):
  P=v[L];c=P.mean(0);X=P[:,0]-c[0];Y=P[:,2]-c[2]      # front projection (x, up)
  idx=list(range(len(L)));area=sum(X[i]*Y[(i+1)%len(L)]-X[(i+1)%len(L)]*Y[i] for i in range(len(L)))
  sg=1 if area>0 else -1;tris=[]
  def cross(a,b,c_):return sg*((X[b]-X[a])*(Y[c_]-Y[a])-(Y[b]-Y[a])*(X[c_]-X[a]))
  def inside(pt,a,b,c_):return cross(a,b,pt)>=0 and cross(b,c_,pt)>=0 and cross(c_,a,pt)>=0
  guard=0
  while len(idx)>3 and guard<10000:
    guard+=1;best=None
    for k in range(len(idx)):
      a,b,c_=idx[k-1],idx[k],idx[(k+1)%len(idx)]
      if cross(a,b,c_)<=1e-12:continue
      if any(inside(q,a,b,c_) for q in idx if q not in(a,b,c_)):continue
      # prefer the fattest ear
      la=np.linalg.norm(P[a]-P[c_]);best=(la,k) if best is None or la<best[0] else best
    if best is None:break
    k=best[1];a,b,c_=idx[k-1],idx[k],idx[(k+1)%len(idx)];tris.append((L[a],L[b],L[c_]));idx.pop(k)
  if len(idx)==3:tris.append(tuple(L[i] for i in idx))
  return tris
cap=[]
for L in loops:
  T=earclip(L)
  # orient to face forward (Anny front = -y)
  for t in T:
    n=np.cross(v[t[1]]-v[t[0]],v[t[2]]-v[t[0]])
    cap.append(t if n[1]<0 else (t[0],t[2],t[1]))
  print(' loop',len(L),'-> tris',len(T))
cap=np.array(cap)
# smoothing region (soft), on the kept head skin; opening rims fully
def under(i,r):
  while i>=0:
    if i==r:return True
    i=PA[i]
  return False
isH=np.array([under(i,BL.index('head')) for i in range(len(BL))]);hw=(m.vertex_bone_weights.numpy()*isH[m.vertex_bone_indices.numpy()]).sum(1)
ss=lambda e0,e1,t:(lambda u:u*u*(3-2*u))(np.clip((t-e0)/(e1-e0),0,1))
kept=np.zeros(NV,bool);kept[np.unique(K)]=True
w=ss(ez+.075,ez+.03,v[:,2])*ss(ez-.11,ez-.08,v[:,2])*ss(ex+.095,ex+.045,np.abs(v[:,0]))*ss(ey+.09,ey+.055,v[:,1])*ss(.85,.97,hw)*kept
rim=np.unique(np.concatenate(loops));w[rim]=1
w=(w>.35).astype(float);w[rim]=1
adjK=[set() for _ in range(NV)]
for t in np.vstack([K,cap]):
  for k in range(3):adjK[t[k]].update((t[(k+1)%3],t[(k+2)%3]))
for _ in range(2):
  g=w.copy()
  for i in np.nonzero(w>.5)[0]:g[list(adjK[i])]=1
  w=g*kept
Lv=np.nonzero(w>.5)[0];print('smoothed verts',len(Lv))
M=json.load(open('../sandbox/meta.json'))
M['face']={'drop':np.nonzero(drop)[0].tolist(),'cap':cap.ravel().tolist(),'L':Lv.tolist(),'w':np.round(w[Lv],3).tolist(),'ring':[]}
json.dump(M,open('../sandbox/meta.json','w'),separators=(',',':'));print('meta MB',os.path.getsize('../sandbox/meta.json')/1e6)
