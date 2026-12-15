import json,numpy as np,torch,anny,warnings;warnings.filterwarnings('ignore')
from anny.face_segmentation import get_face_segmentation_mask
from scipy.spatial import cKDTree
from collections import Counter
m=anny.Anny(local_changes="all",phenotypes="all");F=m.faces.numpy();LL=m.local_change_labels;PL=m.phenotype_labels;BL=list(m.bone_labels);PA=list(m.bone_parents);NV=13718
sf=lambda l:get_face_segmentation_mask(m,[l]).numpy().astype(bool)
eyeF=sf('eye_front.L')|sf('eye_front.R');cavF=sf('eye_cavity.L')|sf('eye_cavity.R')|sf('mouth_cavity');drop=sf('eye_back.L')|sf('eye_back.R')|sf('tongue')
p=torch.full((len(PL),),.5,dtype=torch.float64);p[PL.index('age')]=.78
with torch.no_grad():o=m.get_rest_model(m._get_phenotype_blendshape_coefficients(p[None],torch.zeros(1,len(LL),dtype=torch.float64),torch.zeros(1,0,dtype=torch.float64)))
v=o['rest_vertices'][0].numpy();hb=o['rest_bone_heads'][0].numpy()
def under(i,r):
    while i>=0:
        if i==r:return True
        i=PA[i]
    return False
isH=np.array([under(i,BL.index('head')) for i in range(len(BL))]);VBi=m.vertex_bone_indices.numpy();VWi=m.vertex_bone_weights.numpy();hw=(VWi*isH[VBi]).sum(1)
eL=hb[BL.index('eye.L')];ex,ey,ez=abs(eL[0]),eL[1],eL[2]
ss=lambda e0,e1,t:(lambda u:u*u*(3-2*u))(np.clip((t-e0)/(e1-e0),0,1))
skinF=~drop&~eyeF&~cavF;onskin=np.zeros(NV,bool);onskin[np.unique(F[skinF])]=True
eyev=np.unique(F[eyeF]);oneye=np.zeros(NV,bool);oneye[eyev]=True
# soft face-feature region: brows to below the mouth, cheek to cheek, in front of the eyeballs' centres (Anny frame: front = -y, up = +z)
cav=np.zeros(NV,bool);cav[np.unique(F[cavF])]=True
w=ss(ez+.07,ez+.02,v[:,2])*ss(ez-.105,ez-.075,v[:,2])*ss(ex+.065,ex+.02,np.abs(v[:,0]))*ss(ey+.025,ey-.005,v[:,1])*ss(.85,.97,hw)
cav=np.zeros(NV,bool);cav[np.unique(F[cavF])]=True;w=np.where(oneye|cav,1.,w*onskin)
L=np.nonzero(w>.01)[0];print('smoothed verts',len(L),' fully',int((w>.99).sum()))
Fu=F[skinF];adj=[set() for _ in range(NV)]
for t in Fu:
    for k in range(3):adj[t[k]].update((t[(k+1)%3],t[(k+2)%3]))
rimv=np.unique(F[cavF]);sk=np.zeros(NV,bool);sk[np.unique(F[skinF&~cavF])]=True;rimv=rimv[sk[rimv]]   # verts shared by a cavity and the outer skin = lid/lip edge
cv=np.nonzero(cav&~sk)[0];near=rimv[cKDTree(v[rimv]).query(v[cv])[1]]
print('cavity verts smoothed shut',len(cv),' edge verts',len(rimv))
L=np.nonzero(w>.01)[0];ring=np.nonzero(onskin&(w>.02)&(w<.6))[0]
print('flattened verts',len(L),' fit ring verts',len(ring))
M=json.load(open('../sandbox/meta.json'));M['face']={'drop':np.nonzero(drop)[0].tolist(),'L':L.tolist(),'w':np.round(w[L],3).tolist(),'ring':ring.tolist()}
json.dump(M,open('../sandbox/meta.json','w'),separators=(',',':'));import os;print('meta MB',os.path.getsize('../sandbox/meta.json')/1e6)
