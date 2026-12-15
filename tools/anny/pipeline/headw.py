import json,numpy as np,torch,anny,warnings;warnings.filterwarnings('ignore')
m=anny.Anny(local_changes="all",phenotypes="all");BL=list(m.bone_labels)
par=[a for a in dir(m) if 'parent' in a.lower()];print('parent attrs',par)
P=getattr(m,'bone_parents',None)
if P is None:P=m.bone_parent_indices
P=[int(x) for x in (P.tolist() if hasattr(P,'tolist') else P)]
def under(i,root):
    while i>=0:
        if i==root:return True
        i=P[i]
    return False
H=BL.index('head');isH=np.array([under(i,H) for i in range(len(BL))]);print('head bones',[b for b,h in zip(BL,isH) if h][:12],isH.sum())
VBi=m.vertex_bone_indices.numpy();VWi=m.vertex_bone_weights.numpy();hw=(VWi*isH[VBi]).sum(1)
idx=np.nonzero(hw>.002)[0];print('verts with head weight',len(idx),' >.5:',(hw>.5).sum())
M=json.load(open('../sandbox/meta.json'));M['head']={'i':idx.tolist(),'w':np.round(hw[idx],4).tolist()};json.dump(M,open('../sandbox/meta.json','w'),separators=(',',':'))
