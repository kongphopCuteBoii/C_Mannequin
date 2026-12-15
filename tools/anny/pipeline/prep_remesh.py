import json,numpy as np,torch,anny,warnings,os,triangle as tr;warnings.filterwarnings('ignore')
from anny.face_segmentation import get_face_segmentation_mask
from collections import defaultdict
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
m=anny.Anny(local_changes="all",phenotypes="all");F=m.faces.numpy();LL=m.local_change_labels;PL=m.phenotype_labels;BL=list(m.bone_labels);PA=list(m.bone_parents);NV=13718
sf=lambda l:get_face_segmentation_mask(m,[l]).numpy().astype(bool)
drop=np.zeros(len(F),bool)
for l in ['eye_back.L','eye_back.R','eye_front.L','eye_front.R','eye_cavity.L','eye_cavity.R','mouth_cavity','tongue']:drop|=sf(l)
p=torch.full((len(PL),),.5,dtype=torch.float64);p[PL.index('age')]=.78
with torch.no_grad():o=m.get_rest_model(m._get_phenotype_blendshape_coefficients(p[None],torch.zeros(1,len(LL),dtype=torch.float64),torch.zeros(1,0,dtype=torch.float64)))
v=o['rest_vertices'][0].numpy();hb=o['rest_bone_heads'][0].numpy()
eL=hb[BL.index('eye.L')];ex,ey,ez=abs(eL[0]),eL[1],eL[2]
ss=lambda e0,e1,t:(lambda u:u*u*(3-2*u))(np.clip((t-e0)/(e1-e0),0,1))
# face region by face centroid: an ellipse-ish front window, brows to under the lips, cheek to cheek
c=v[F].mean(1)
W_=ex+np.interp(c[:,2],[ez-.075,ez-.01],[.018,__LX]);rr=(c[:,0]/W_)**2+((c[:,2]-(ez-__CZ))/__HZ)**2
wf=ss(1.1,.9,rr)*ss(ey+.06,ey+.035,c[:,1])
RF=drop|(wf>.5)
# anything cut off from the main body (pockets, islands) joins the region
keep=np.nonzero(~RF)[0];K=F[keep]
rows=np.repeat(np.arange(len(K)),3);ed=defaultdict(list)
for i,t in enumerate(K):
  for k in range(3):a,b=t[k],t[(k+1)%3];ed[(min(a,b),max(a,b))].append(i)
pr=[(f[0],f[1]) for f in ed.values() if len(f)==2];pr=np.array(pr)
G=coo_matrix((np.ones(len(pr)),(pr[:,0],pr[:,1])),shape=(len(K),len(K)));nc,lab=connected_components(G,directed=False)
big=np.bincount(lab).argmax();RF[keep[lab!=big]]=True
keep=np.nonzero(~RF)[0];K=F[keep]
cnt=defaultdict(int)
for t in K:
  for k in range(3):a,b=t[k],t[(k+1)%3];cnt[(min(a,b),max(a,b))]+=1
nxt={}
for t in K:
  for k in range(3):
    a,b=t[k],t[(k+1)%3]
    if cnt[(min(a,b),max(a,b))]==1:nxt[a]=b
loops=[];seen=set()
for s0 in list(nxt):
  if s0 in seen:continue
  L=[s0];seen.add(s0);cc=nxt[s0]
  while cc!=s0 and cc not in seen:L.append(cc);seen.add(cc);cc=nxt.get(cc)
  if cc==s0:loops.append(L)
print('boundary loops',[len(L) for L in loops])
B=max(loops,key=len);B=np.array(B)
P2=np.c_[v[B,0],v[B,2]];n=len(B)
el=np.linalg.norm(np.diff(np.r_[v[B],v[B[:1]]],axis=0),axis=1).mean();print('rim verts',n,'mean edge mm',el*1000)
A=tr.triangulate({'vertices':P2,'segments':np.c_[np.arange(n),(np.arange(n)+1)%n]},'pq30Ya%f'%(el*el*.3))
V2=A['vertices'];T=A['triangles'];assert np.allclose(V2[:n],P2)
nn=len(V2)-n;print('new verts',nn,'patch tris',len(T))
idx=np.r_[B,NV+np.arange(nn)];T=idx[T]
# live "lift" source per new vertex: the front-most original face vertex under it (for the warm start and the soft masses)
# lift: front-most hit along the view axis on Anny's own face surface (eyeball fronts included = soft closed lids), barycentric, so it moves with the body
eyeF=sf('eye_front.L')|sf('eye_front.R');cand=np.nonzero((RF&~drop)|eyeF)[0];TT=F[cand]
a2=v[TT][:,:,[0,2]];yy=v[TT][:,:,1]
near=[];bw=[]
for q in V2[n:]:
  d=a2-q;x0,y0=a2[:,0,0]-q[0],a2[:,0,1]-q[1]
  e1=a2[:,1]-a2[:,0];e2=a2[:,2]-a2[:,0];den=e1[:,0]*e2[:,1]-e1[:,1]*e2[:,0];den=np.where(np.abs(den)<1e-14,1e-14,den)
  u=((q[0]-a2[:,0,0])*e2[:,1]-(q[1]-a2[:,0,1])*e2[:,0])/den;w_=(e1[:,0]*(q[1]-a2[:,0,1])-e1[:,1]*(q[0]-a2[:,0,0]))/den
  ok=(u>=-1e-6)&(w_>=-1e-6)&(u+w_<=1+1e-6)
  if not ok.any():
    k=np.argmin(np.linalg.norm(a2.mean(1)-q,axis=1));near.append(TT[k].tolist());bw.append([1/3,1/3,1/3]);continue
  ks=np.nonzero(ok)[0];depth=(1-u[ks]-w_[ks])*yy[ks,0]+u[ks]*yy[ks,1]+w_[ks]*yy[ks,2];k=ks[np.argmin(depth)];kk=np.argmin(depth)
  near.append(TT[k].tolist());bw.append([float(1-u[k]-w_[k]),float(u[k]),float(w_[k])])
near=np.array(near);bw=np.round(np.array(bw),4)

dir0={}
for t in K:
  for k in range(3):dir0[(t[k],t[(k+1)%3])]=1
if sum(1 for t in T for k in range(3) if (t[k],t[(k+1)%3]) in dir0)>n/2:T=T[:,[0,2,1]]
# consistency with the rim: the kept face on each rim edge must run opposite
M=json.load(open('../sandbox/meta.json'))
M['face']={'drop':np.nonzero(RF)[0].tolist(),'nnew':int(nn),'patch':T.ravel().tolist(),'near':near.ravel().tolist(),'bw':bw.ravel().tolist(),'rim':B.tolist()}
json.dump(M,open('../sandbox/meta.json','w'),separators=(',',':'));print('meta MB',os.path.getsize('../sandbox/meta.json')/1e6)
# orientation check against the kept mesh
dir_={}
for t in K:
  for k in range(3):dir_[(t[k],t[(k+1)%3])]=1
bad=sum(1 for t in T for k in range(3) if (t[k],t[(k+1)%3]) in dir_);print('patch edges running the same way as kept faces (should be 0):',bad)

be=[(t[k],t[(k+1)%3]) for t in T for k in range(3) if (t[k],t[(k+1)%3]) in dir_];print('bad at',[tuple(np.round(v[a][[0,1,2]]-[0,ey,ez],3)) for a,b in be])
# live landmarks for the sculpted mannequin forms
eL=np.unique(F[sf('eye_front.L')]);eR=np.unique(F[sf('eye_front.R')])
mid=np.nonzero((np.abs(v[:,0])<.004))[0]
nose=mid[(v[mid,2]>ez-.06)&(v[mid,2]<ez-.01)];nose=int(nose[np.argmin(v[nose,1])])
chin=mid[(v[mid,2]>ez-.13)&(v[mid,2]<ez-.08)];chin=int(chin[np.argmin(v[chin,1])])
print('nose tip below eyes cm',(ez-v[nose,2])*100,'chin below eyes cm',(ez-v[chin,2])*100)
M=json.load(open('../sandbox/meta.json'));M['face']['lm']={'eL':eL.tolist(),'eR':eR.tolist(),'nose':nose,'chin':chin}
json.dump(M,open('../sandbox/meta.json','w'),separators=(',',':'))
M=json.load(open('../sandbox/meta.json'));M['face']['uv']=np.round(V2[n:],5).ravel().tolist();M['face']['uvr']=np.round(V2[:n],5).ravel().tolist()
json.dump(M,open('../sandbox/meta.json','w'),separators=(',',':'));print('uv stored')
# soft smoothing band: cheeks, jaw, chin, temples (Anny's own skin around the patch); fades before ears, skull back, neck
def under(i,r):
  while i>=0:
    if i==r:return True
    i=PA[i]
  return False
isH=np.array([under(i,BL.index('head')) for i in range(len(BL))]);hw=(m.vertex_bone_weights.numpy()*isH[m.vertex_bone_indices.numpy()]).sum(1)
kept=np.zeros(NV,bool);kept[np.unique(F[~RF])]=True
sw=ss(ey+.085,ey+.05,v[:,1])*ss(ez+.07,ez+.035,v[:,2])*ss(ex+.085,ex+.06,np.abs(v[:,0]))*ss(.55,.85,hw)*kept
SI=np.nonzero(sw>.01)[0];print('smooth band verts',len(SI))
M=json.load(open('../sandbox/meta.json'));M['face']['sm']={'i':SI.tolist(),'w':np.round(sw[SI],3).tolist()}
json.dump(M,open('../sandbox/meta.json','w'),separators=(',',':'))
