import sys,numpy as np
sys.argv=['x'];exec(open('damage.py').read().split('for m in sys.argv')[0])
for m in ['0','k']:
  R,F=rglb(f'm{m}_rest.glb');P,_=rglb(f'm{m}_reachup.glb');er,_=tri_stats(R,F);ep,_=tri_stats(P,F);s=ep/np.maximum(er,1e-9)
  y0,y1=R[:,1].min(),R[:,1].max();H=y1-y0;c=R[F].mean(1);t=(c[:,1]-y0)/H;ax=np.abs(c[:,0]-R[:,0].mean())/H
  hot=(s>2).any(1);print(f'model {m}: tris with an edge >2x: {hot.sum()} of {len(F)} ({hot.mean()*100:.2f}%)')
  for lo,hi,lab in [(.78,.86,'shoulder/armpit band'),(.86,1,'neck+head'),(.5,.78,'torso'),(0,.5,'legs')]:
    k=hot&(t>=lo)&(t<hi);print(f'   {lab:22s} {k.sum():5d}  |x|/H median {np.median(ax[k]) if k.any() else 0:.3f}')
