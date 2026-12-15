import json,numpy as np,torch,anny,warnings,scipy.sparse as sp,scipy.sparse.linalg as sla;warnings.filterwarnings('ignore')
m=anny.Anny(local_changes="all",phenotypes="all");F=m.faces.numpy();LL=m.local_change_labels;PL=m.phenotype_labels;BL=list(m.bone_labels);NV=13718
def rest(lc={},**kw):
    p=torch.full((len(PL),),.5,dtype=torch.float64)
    for k,v in kw.items():p[PL.index(k)]=v
    l=torch.zeros(len(LL),dtype=torch.float64)
    for k,v in lc.items():l[LL.index(k)]=v
    with torch.no_grad():return m.get_rest_model(m._get_phenotype_blendshape_coefficients(p[None],l[None],torch.zeros(1,0,dtype=torch.float64)))['rest_vertices'][0].numpy()
v0=rest();d=np.linalg.norm(rest({'measure-waist-circ-incr':1})-v0,axis=1)
z=v0[:,2];s=d>.05*d.max();print('native waist target: z range of moved verts',z[s].min().round(3),z[s].max().round(3),' peak z',z[d.argmax()].round(3),' max cm',(d.max()*100).round(2))
for t in np.linspace(z[s].min(),z[s].max(),9):b=np.abs(z-t)<.01;print(f'  z {t:+.3f} mean move {d[b&s].mean()*100 if (b&s).any() else 0:.2f} cm')
VBi=m.vertex_bone_indices.numpy();VWi=m.vertex_bone_weights.numpy();isarm=np.array([any(q in b for q in ('arm','hand','finger','wrist','shoulder','clavicle','metacarpal')) for b in BL]);armw=np.clip((VWi*isarm[VBi]).sum(1),0,1)
E=np.r_[F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]];A=sp.csr_matrix((np.ones(len(E)),(E[:,0],E[:,1])),shape=(NV,NV));A=((A+A.T)>0).astype(float);deg=np.asarray(A.sum(1)).ravel();Lg=sp.diags(deg)-A
ss=lambda e0,e1,t:(lambda u:u*u*(3-2*u))(np.clip((t-e0)/(e1-e0),0,1))
db=np.linalg.norm(rest(gender=1,cupsize=1.)-rest(gender=1),axis=1)+np.linalg.norm(rest({'measure-bust-circ-incr':1,'breast-volume-vert-up':1},gender=1)-rest(gender=1),axis=1)
bm=np.clip(db/(.15*db.max()),0,1);bm=sla.spsolve((sp.diags(deg)+2*Lg).tocsc(),deg*bm);bm=np.clip(bm/.5,0,1)   # Anny's own breast region (what cupsize / bust targets move), slightly grown
w=d/d.max()*(1-armw)*(1-ss(.23,.29,z))*(1-bm);w=sla.spsolve((sp.diags(deg)+4*Lg).tocsc(),deg*w);w=w/w.max();w[w<.02]=0
mi=__import__('scipy.spatial',fromlist=['x']).cKDTree(v0).query(v0*[-1,1,1])[1];w=.5*(w+w[mi])
idx=np.nonzero(w)[0];mid=np.abs(v0[:,0])<.004
fr=mid&(v0[:,1]<0)&(w>0);bk=mid&(v0[:,1]>0)&(w>0)
fi=np.nonzero(fr)[0];bi=np.nonzero(bk)[0]
f_=fi[np.abs(z[idx][:,None]-z[fi][None]).argmin(1)];b_=bi[np.abs(z[idx][:,None]-z[bi][None]).argmin(1)]
print('waist verts',len(idx),' front-mid',len(fi),' back-mid',len(bi),' arm weight in region max',armw[idx].max().round(3))
json.dump({'i':idx.tolist(),'w':np.round(w[idx],4).tolist(),'f':f_.tolist(),'b':b_.tolist()},open('../waist.json','w'))
