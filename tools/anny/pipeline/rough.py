import numpy as np,json,sys
z=np.load('headexport_v2.npz');u=z['u']
for m in [0,2,3,4,5,6]:
  for tag in sys.argv[1:]:
    r=json.load(open(f'{tag}_{m}.json'));P=np.array(r['P']).reshape(-1,3);I=np.array(r['I']).reshape(-1,3)
    n=np.cross(P[I[:,1]]-P[I[:,0]],P[I[:,2]]-P[I[:,0]]);n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-12
    E={};ang=[];mid=[]
    for t,f in enumerate(I):
      for k in range(3):
        e=tuple(sorted((f[k],f[(k+1)%3])))
        if e in E:ang.append(np.degrees(np.arccos(np.clip(n[t]@n[E[e]],-1,1))));mid.append(P[list(e)].mean(0))
        else:E[e]=t
    ang=np.array(ang);mid=np.array(mid);T=np.load(f'T_m{m}.npy');cut=T[:,1].min()
    rad=np.linalg.norm(mid[:,[0,2]]-T[:,[0,2]].mean(0),axis=1);k0=rad<.09
    s=f'{tag} m{m}:'
    for lo in [-.04,-.02,-.01,-.005,0,.005,.01,.02]:
      k=k0&(mid[:,1]>=cut+lo)&(mid[:,1]<cut+lo+.005);s+=' [%+.1f]%.1f'%(lo*100,np.percentile(ang[k],95) if k.any() else 0)
    print(s)
