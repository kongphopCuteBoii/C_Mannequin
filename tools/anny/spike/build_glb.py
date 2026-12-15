# build_glb.py MODE OUT.glb : rigged (game-engine) GLB of the live per-mode mesh, for testing in C_Mannequin
import sys,json,struct,numpy as np,scipy.sparse as sp
m=int(sys.argv[1]);out=sys.argv[2];NV=13718
r=json.load(open(f'expt_{m}.json'));P=np.array(r['P'],np.float64).reshape(-1,3);I=np.array(r['I'],np.int64).reshape(-1,3)
z=np.load('rig_ge.npz');lab=[str(s) for s in z['labels']];par=z['parents'];nb=len(lab)
J=np.einsum('bk,bkd->bd',z['rw'],P[z['ridx']])
n=len(P);used=np.zeros(n,bool);used[I.ravel()]=True
# dense weights for base verts, diffuse into subdivision / face-patch verts
W=np.zeros((n,nb));vbi,vbw=z['vbi'],z['vbw'];known=np.zeros(n,bool);known[:NV]=True
for k in range(vbi.shape[1]):W[np.arange(NV),vbi[:,k]]+=vbw[:,k]
known&=W.sum(1)>0
e=np.concatenate([I[:,[0,1]],I[:,[1,2]],I[:,[2,0]]]);e=np.concatenate([e,e[:,::-1]])
A=sp.coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),shape=(n,n)).tocsr();A.data[:]=1;deg=np.asarray(A.sum(1)).ravel()
Dn=sp.diags(1/np.maximum(deg,1))@A;unk=np.where(used&~known)[0]
for it in range(400):W[unk]=(Dn@W)[unk]
s=W.sum(1);print('mode',m,'verts',used.sum(),'diffused',len(unk),'unweighted left',int(((s<1e-6)&used).sum()))
# top-4
idx=np.argsort(-W,1)[:,:4];wt=np.take_along_axis(W,idx,1);wt/=np.maximum(wt.sum(1,keepdims=True),1e-12)
# compact to referenced verts
keep=np.where(used)[0];remap=-np.ones(n,int);remap[keep]=np.arange(len(keep))
Pk=P[keep].astype(np.float32);Ik=remap[I].astype(np.uint32);jk=idx[keep].astype(np.uint16);wk=wt[keep].astype(np.float32)
N=np.zeros_like(P);fn=np.cross(P[I[:,1]]-P[I[:,0]],P[I[:,2]]-P[I[:,0]])
for k in range(3):np.add.at(N,I[:,k],fn)
N=N[keep];N/=np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-12);N=N.astype(np.float32)
ibm=np.zeros((nb,16),np.float32)
for b in range(nb):M=np.eye(4);M[:3,3]=-J[b];ibm[b]=M.T.ravel()   # column-major
# --- GLB
bufs=[];views=[];accs=[];off=0
def add(arr,target,comp,typ,mn=None,mx=None):
  global off;b=arr.tobytes();pad=(-len(b))%4;bufs.append(b+b'\0'*pad);v={'buffer':0,'byteOffset':off,'byteLength':len(b)}
  if target:v['target']=target
  views.append(v);off+=len(b)+pad;a={'bufferView':len(views)-1,'componentType':comp,'count':len(arr),'type':typ}
  if mn is not None:a['min']=mn;a['max']=mx
  accs.append(a);return len(accs)-1
aP=add(Pk,34962,5126,'VEC3',Pk.min(0).tolist(),Pk.max(0).tolist());aN=add(N,34962,5126,'VEC3');aJ=add(jk,34962,5123,'VEC4');aW=add(wk,34962,5126,'VEC4')
aI=add(Ik.ravel(),34963,5125,'SCALAR');aB=add(ibm,None,5126,'MAT4')
nodes=[];kids={b:[] for b in range(nb)}
for b in range(nb):
  t=J[b]-(J[par[b]] if par[b]>=0 else 0);nodes.append({'name':lab[b],'translation':[float(x) for x in t]})
  if par[b]>=0:kids[par[b]].append(b)
for b in range(nb):
  if kids[b]:nodes[b]['children']=kids[b]
roots=[b for b in range(nb) if par[b]<0]
nodes.append({'name':'anny_body','mesh':0,'skin':0})
g={'asset':{'version':'2.0','generator':'cuteboii anny spike'},'scene':0,'scenes':[{'nodes':roots+[nb]}],'nodes':nodes,
 'meshes':[{'name':'anny_body','primitives':[{'attributes':{'POSITION':aP,'NORMAL':aN,'JOINTS_0':aJ,'WEIGHTS_0':aW},'indices':aI,'material':0}]}],
 'materials':[{'name':'skin','pbrMetallicRoughness':{'baseColorFactor':[.8,.75,.7,1],'metallicFactor':0,'roughnessFactor':.8}}],
 'skins':[{'joints':list(range(nb)),'inverseBindMatrices':aB,'skeleton':roots[0]}],
 'accessors':accs,'bufferViews':views,'buffers':[{'byteLength':off}]}
js=json.dumps(g,separators=(',',':')).encode();js+=b' '*((-len(js))%4);bin_=b''.join(bufs)
with open(out,'wb') as f:
  f.write(struct.pack('<III',0x46546C67,2,12+8+len(js)+8+len(bin_)));f.write(struct.pack('<II',len(js),0x4E4F534A));f.write(js);f.write(struct.pack('<II',len(bin_),0x004E4942));f.write(bin_)
print('wrote',out,'%.1f MB'%((12+16+len(js)+len(bin_))/1e6),'| head',J[lab.index('head')].round(3),'ball_l z %.3f foot_l z %.3f'%(J[lab.index('ball_l'),2],J[lab.index('foot_l'),2]),'clav_l x %.3f'%J[lab.index('clavicle_l'),0])
