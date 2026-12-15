import os,sys,warnings;warnings.filterwarnings('ignore');sys.path.insert(0,os.environ.get('ANNY_WHEEL','wheel'))
import torch,anny,numpy as np
from scipy.spatial import cKDTree
m=anny.Anny(rig="game_engine",local_changes="all")
V0=m.template_vertices.double().numpy();BS=m.blendshapes.double().numpy();J0=m.template_bone_heads.double().numpy();JB=m.bone_heads_blendshapes.double().numpy()
print('V0',V0.shape,'BS',BS.shape,'J0',J0.shape,'JB',JB.shape)
nb=len(J0);K=48;lam=1e-3
# samples: template + random combos of blendshapes (coeffs in [-1,1], sparse-ish)
rng=np.random.default_rng(0);S=300
kw={k:torch.tensor(rng.uniform(lo,hi,S)) for k,(lo,hi) in dict(gender=(0,1),age=(.45,1),muscle=(0,1),weight=(0,1),height=(0,1),proportions=(0,1),cupsize=(0,1),firmness=(0,1),african=(0,1),asian=(0,1),caucasian=(0,1)).items()}
with torch.no_grad():C=m.get_phenotype_blendshape_coefficients(**kw).double().numpy().reshape(S,-1)
print('coeff matrix',C.shape)
tree=cKDTree(V0);R={}
errs=[]
for b in range(nb):
  d0,_=tree.query(J0[b]);K=48 if d0<.03 else 240;_,idx=tree.query(J0[b],K)
  Vs=V0[idx][None]+np.einsum('sk,kvd->svd',C,BS[:,idx]);Js=J0[b][None]+C@JB[:,b]   # S x K x 3, S x 3
  # min sum_s ||Vs^T w - Js||^2 + lam*||w-1/K||^2  s.t. sum w=1  -> KKT
  A=np.einsum('skd,sld->kl',Vs,Vs)+lam*np.eye(K)*len(C);bvec=np.einsum('skd,sd->k',Vs,Js)+lam*len(C)/K
  M=np.block([[2*A,np.ones((K,1))],[np.ones((1,K)),np.zeros((1,1))]]);r=np.r_[2*bvec,1];w=np.linalg.solve(M,r)[:K]
  pred=np.einsum('skd,k->sd',Vs,w);e=np.linalg.norm(pred-Js,axis=1);errs.append(np.percentile(e,95))
  R[b]=(idx,w)
labels=list(m.bone_labels);print('over 10 mm:',[(labels[i],round(e*1e3,1)) for i,e in enumerate(errs) if e>.01]);par=[int(p) for p in m.bone_parents]
bad=[(labels[i],round(e*1e3,1)) for i,e in enumerate(errs) if e>.01] if 0 else None
print('joint regressor 95th-pct error over samples: median %.2f mm, worst %.2f mm (%s)'%(np.median(errs)*1e3,max(errs)*1e3,labels[int(np.argmax(errs))]))
np.savez('rig_ge.npz',labels=np.array(labels),parents=np.array(par),ridx=np.array([np.pad(R[b][0],(0,240-len(R[b][0]))) for b in range(nb)]),rw=np.array([np.pad(R[b][1],(0,240-len(R[b][1]))) for b in range(nb)]),
  vbi=m.vertex_bone_indices.numpy(),vbw=m.vertex_bone_weights.double().numpy())
