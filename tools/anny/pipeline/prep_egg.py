import json,numpy as np,anny,warnings;warnings.filterwarnings('ignore')
from anny.face_segmentation import get_face_segmentation_mask
m=anny.Anny(local_changes="all",phenotypes="all")
sf=lambda l:get_face_segmentation_mask(m,[l]).numpy().astype(bool)
drop=sf('eye_back.L')|sf('eye_back.R')|sf('eye_cavity.L')|sf('eye_cavity.R')|sf('mouth_cavity')|sf('tongue')
M=json.load(open('../sandbox/meta.json'));M['face']={'drop':np.nonzero(drop)[0].tolist()}
json.dump(M,open('../sandbox/meta.json','w'),separators=(',',':'));import os;print('dropped faces',drop.sum(),' meta MB',os.path.getsize('../sandbox/meta.json')/1e6)
