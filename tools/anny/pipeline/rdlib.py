import numpy as np,os
# repo-relative paths for the Anny head pipeline
HERE=os.path.dirname(os.path.abspath(__file__))
HEADS=os.path.join(HERE,'..','heads')
def rd(p):
  V=[];F=[]
  for l in open(p):
    if l.startswith('v '):V.append(list(map(float,l.split()[1:4])))
    elif l.startswith('f '):
      f=[int(x.split('/')[0])-1 for x in l.split()[1:]]
      for k in range(1,len(f)-1):F.append([f[0],f[k],f[k+1]])
  return np.array(V),np.array(F)
