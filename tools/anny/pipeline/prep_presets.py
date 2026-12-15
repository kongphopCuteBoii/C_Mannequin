import json,numpy as np,torch,anny,warnings,scipy.sparse as sp,scipy.sparse.linalg as sla;warnings.filterwarnings('ignore')
from anny.face_segmentation import get_face_segmentation_mask
m=anny.Anny(local_changes="all",phenotypes="all");F=m.faces.numpy();LL=m.local_change_labels;PL=m.phenotype_labels;BL=list(m.bone_labels);PA=list(m.bone_parents);NV=13718
J=['spine05','neck01','head','clavicle.L','clavicle.R','upperarm01.L','upperarm01.R','lowerarm01.L','lowerarm01.R','wrist.L','wrist.R','upperleg01.L','upperleg01.R','lowerleg01.L','lowerleg01.R','foot.L','foot.R']
rng=np.random.default_rng(0)
def body(p,lc=None):
    with torch.no_grad():o=m.get_rest_model(m._get_phenotype_blendshape_coefficients(torch.tensor(p)[None],(lc if lc is not None else torch.zeros(len(LL),dtype=torch.float64))[None],torch.zeros(1,0,dtype=torch.float64)))
    return o['rest_vertices'][0].numpy(),o['rest_bone_heads'][0].numpy()
X=[];Y=[]
for s in range(260):
    p=rng.uniform(0,1,len(PL));p[PL.index('age')]=rng.uniform(.55,1) if s%4 else rng.uniform(0,1)
    lc=torch.tensor(rng.normal(0,.25,len(LL))*(rng.uniform(size=len(LL))<.15),dtype=torch.float64).clamp(-1,1)
    v,h=body(p,lc);X.append(v);Y.append(h[[BL.index(j) for j in J]])
X=np.array(X);Y=np.array(Y);v0=X[0];tr=slice(0,220);te=slice(220,None)
R={'i':[],'a':[]};err=[]
for jj,j in enumerate(J):
    c=np.argsort(np.linalg.norm(v0-Y[0,jj],axis=1))[:120]
    A=X[tr][:,c,:].transpose(0,2,1).reshape(-1,len(c));b=Y[tr][:,jj,:].reshape(-1)
    # affine weights: sum to 1 (solve with a heavy constraint row) + ridge
    Aa=np.r_[A,1e3*np.ones((1,len(c))),1e-3*np.eye(len(c))];ba=np.r_[b,1e3,np.zeros(len(c))]
    a=np.linalg.lstsq(Aa,ba,rcond=None)[0];keep=np.argsort(-np.abs(a))[:60];a2=np.linalg.lstsq(np.r_[A[:,keep],1e3*np.ones((1,60)),1e-3*np.eye(60)],np.r_[b,1e3,np.zeros(60)],rcond=None)[0]
    pr=np.einsum('svk,v->sk',X[te][:,c[keep],:],a2);e=np.linalg.norm(pr-Y[te][:,jj],axis=1);err.append(e.max()*1000)
    R['i'].append(c[keep].tolist());R['a'].append(np.round(a2,6).tolist())
print('joint regressor held-out max error per joint (mm):',dict(zip(J,np.round(err,2))))
# segments
SEG={'root':0,'pelvis.L':0,'pelvis.R':0}
names=['pelvis','torso','neck','head','clav.L','clav.R','uarm.L','uarm.R','larm.L','larm.R','hand.L','hand.R','uleg.L','uleg.R','lleg.L','lleg.R','foot.L','foot.R']
own={'spine05':'torso','spine04':'torso','spine03':'torso','spine02':'torso','spine01':'torso','neck01':'neck','neck02':'neck','neck03':'neck','head':'head'}
for s in 'LR':own.update({f'clavicle.{s}':f'clav.{s}',f'shoulder01.{s}':f'clav.{s}',f'upperarm01.{s}':f'uarm.{s}',f'upperarm02.{s}':f'uarm.{s}',f'lowerarm01.{s}':f'larm.{s}',f'lowerarm02.{s}':f'larm.{s}',f'wrist.{s}':f'hand.{s}',f'upperleg01.{s}':f'uleg.{s}',f'upperleg02.{s}':f'uleg.{s}',f'lowerleg01.{s}':f'lleg.{s}',f'lowerleg02.{s}':f'lleg.{s}',f'foot.{s}':f'foot.{s}',f'pelvis.{s}':'pelvis'})
own['root']='pelvis'
def seg(b):
    i=b
    while True:
        if BL[i] in own:return names.index(own[BL[i]])
        i=PA[i]
bseg=np.array([seg(i) for i in range(len(BL))])
VBi=m.vertex_bone_indices.numpy();VWi=m.vertex_bone_weights.numpy();SW=np.zeros((NV,len(names)))
for k in range(VBi.shape[1]):np.add.at(SW,(np.arange(NV),bseg[VBi[:,k]]),VWi[:,k])
top=np.argsort(-SW,1)[:,:4];tw=np.take_along_axis(SW,top,1);tw=tw/tw.sum(1,keepdims=True);q=np.round(tw*255).astype(int)
print('segment weight: verts needing >2 segments',(tw[:,2]>.01).sum())
# hide-face: fill the eyes/brows/nose/mouth area; eyeballs are kept and pushed flush with the filled lids; cavities + tongue dropped
def seg_faces(l):return get_face_segmentation_mask(m,[l]).numpy().astype(bool)
eyef={s:seg_faces('eye_front.'+s)|seg_faces('eye_back.'+s) for s in 'LR'}
fm=seg_faces('eye_cavity.L')|seg_faces('eye_cavity.R')|seg_faces('mouth_cavity')|seg_faces('tongue')
eyev={s:np.unique(F[eyef[s]]) for s in 'LR'};alleye=np.zeros(NV,bool)
for s_ in 'LR':alleye[eyev[s_]]=True
cav=np.zeros(NV,bool);cav[np.unique(F[fm])]=True;skinF=~fm&~eyef['L']&~eyef['R'];cav[np.unique(F[skinF])]=False
vd,hd=body(np.full(len(PL),.5))
eL=hd[BL.index('eye.L')];ex=abs(eL[0]);ez=eL[2];ey=eL[1];hw=SW[:,names.index('head')]
Fs=F[skinF];E=np.r_[Fs[:,[0,1]],Fs[:,[1,2]],Fs[:,[2,0]]];A=sp.csr_matrix((np.ones(len(E)),(E[:,0],E[:,1])),shape=(NV,NV));A=((A+A.T)>0).astype(float)
onskin=np.zeros(NV,bool);onskin[np.unique(Fs)]=True
face=onskin&(hw>.9)&(vd[:,1]<ey+.004)&(vd[:,2]<ez+.03)&(vd[:,2]>ez-.08)&(np.abs(vd[:,0])<ex+.028)
I=np.nonzero(face)[0];r1=np.unique(A[I].indices);r1=r1[~face[r1]];m1=face.copy();m1[r1]=True;r2=np.unique(A[np.nonzero(m1)[0]].indices);r2=r2[~m1[r2]]
Bd=np.r_[r1,r2];sub=np.r_[I,Bd];Asub=A[sub][:,sub];deg=np.asarray(Asub.sum(1)).ravel();L=sp.diags(deg)-Asub;L2=(L@L).tocsc()
nI=len(I);K=-sla.spsolve(L2[:nI,:nI].tocsc(),L2[:nI,nI:].toarray())
fill=K@vd[Bd];print('face verts',nI,' boundary',len(Bd),' default-body fill moves max %.1f mm'%(np.linalg.norm(fill-vd[I],axis=1).max()*1000))
# eyelid rim: skin edges used by only one skin face (mesh boundary) next to each eye
from collections import Counter
ec=Counter(tuple(sorted(e)) for e in E.tolist());bv=np.unique([a for e,c in ec.items() if c==1 for a in e])
rim={}
for s_ in 'LR':
    c=vd[eyev[s_]].mean(0);d=np.linalg.norm(vd[bv]-c,axis=1);rim[s_]=bv[(d<.03)&face[bv]].tolist();print('eye',s_,'eyeball verts',len(eyev[s_]),'rim verts',len(rim[s_]))
Mj=json.load(open('../sandbox/meta.json'))
Mj['rig']={'J':J,'reg':R,'seg':names,'si':top.astype(int).ravel().tolist(),'sw':q.ravel().tolist()}
Mj['face']={'I':I.tolist(),'B':Bd.tolist(),'K':np.round(K,5).ravel().tolist(),'drop':np.nonzero(fm)[0].tolist(),'eyes':[{'v':eyev[s_].tolist(),'rim':rim[s_]} for s_ in 'LR']}
json.dump(Mj,open('../sandbox/meta.json','w'),separators=(',',':'))
import os;print('meta MB',os.path.getsize('../sandbox/meta.json')/1e6)
