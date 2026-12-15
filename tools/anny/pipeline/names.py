import json,re
L=list(json.load(open('sandbox/meta.json'))['locals'])
# explicit names: base key (without l-/r-) -> (label, minus meaning, plus meaning)
O={
'lowerarm-scale-depth-incr':('Forearm depth','thinner','deeper'),'upperarm-scale-horiz-incr':('Upper arm width','narrower','wider'),'upperarm-fat-incr':('Upper arm fat','leaner','fatter'),
'measure-upperarm-length-incr':('Upper arm length','shorter','longer'),'lowerarm-fat-incr':('Forearm fat','leaner','fatter'),'lowerarm-scale-horiz-incr':('Forearm width','narrower','wider'),
'lowerarm-muscle-incr':('Forearm muscle','less','more'),'upperarm-shoulder-muscle-incr':('Deltoid (shoulder muscle)','smaller','bigger'),'measure-upperarm-circ-incr':('Upper arm girth','thinner','thicker'),
'upperarm-scale-depth-incr':('Upper arm depth','thinner','deeper'),'lowerarm-scale-vert-incr':('Forearm length (scale)','shorter','longer'),'measure-lowerarm-length-incr':('Forearm length','shorter','longer'),
'upperarm-muscle-incr':('Biceps & triceps','less','more'),'upperarm-scale-vert-incr':('Upper arm length (scale)','shorter','longer'),
'breast-point-incr':('Breast pointiness','rounder','pointier'),'nipple-point-incr':('Nipple projection','flatter','more'),'nipple-size-incr':('Areola size','smaller','larger'),
'breast-dist-incr':('Breast spacing','closer','wider apart'),'breast-volume-vert-up':('Breast fullness (low/high)','fuller below','fuller above'),'breast-trans-up':('Breast height','lower','higher'),
'buttocks-volume-incr':('Buttocks volume','smaller','larger'),
'cheek-trans-up':('Cheek height','lower','higher'),'cheek-volume-incr':('Cheek fullness','hollower','fuller'),'cheek-inner-incr':('Inner cheek','flatter','fuller'),'cheek-bones-incr':('Cheekbones','softer','stronger'),
'chin-jaw-drop-incr':('Jaw drop','higher','lower'),'chin-height-incr':('Chin height','shorter','taller'),'chin-prominent-incr':('Chin projection','receding','prominent'),'chin-bones-incr':('Jaw width','narrower','wider'),
'chin-width-incr':('Chin width','narrower','wider'),'chin-cleft-incr':('Chin cleft','none','deeper'),'chin-prognathism-incr':('Underbite (jaw forward)','back','forward'),
'ear-lobe-incr':('Earlobe size','smaller','larger'),'ear-shape-round':('Ear shape','pointed','round'),'ear-trans-forward':('Ear position','back','forward'),'ear-rot-forward':('Ear tilt','back','forward'),
'ear-trans-up':('Ear height','lower','higher'),'ear-scale-vert-incr':('Ear height (scale)','shorter','taller'),'ear-flap-incr':('Ear flap','flatter','more'),'ear-shape-triangle':('Ear shape (square/triangle)','square','triangular'),
'ear-scale-incr':('Ear size','smaller','larger'),'ear-scale-depth-incr':('Ear depth','thinner','deeper'),'ear-wing-incr':('Ear stick-out','flatter','sticks out'),
'eyebrows-angle-up':('Brow angle','down','up'),'eyebrows-trans-up':('Brow height','lower','higher'),'eyebrows-trans-forward':('Brow ridge','back','forward'),
'eye-corner1-up':('Inner eye corner','down','up'),'eye-corner2-up':('Outer eye corner','down','up'),'eye-height1-incr':('Eye opening (inner)','narrower','wider'),'eye-height2-incr':('Eye opening (middle)','narrower','wider'),
'eye-height3-incr':('Eye opening (outer)','narrower','wider'),'eye-scale-incr':('Eye size','smaller','larger'),'eye-push1-out':('Upper lid','in','out'),'eye-push2-out':('Lower lid','in','out'),
'eye-eyefold-up':('Eyelid fold','lower','higher'),'eye-eyefold-angle-up':('Eyelid fold angle','down','up'),'eye-bag-incr':('Eye bags','none','more'),'eye-bag-height-incr':('Eye bag height','lower','higher'),
'eye-bag-out':('Eye bag puffiness','in','out'),'eye-trans-up':('Eye height','lower','higher'),'eye-trans-out':('Eye spacing','closer','wider'),'eye-epicanthus-out':('Epicanthic fold','less','more'),
'foot-scale-horiz-incr':('Foot width','narrower','wider'),'foot-trans-out':('Foot position (in/out)','in','out'),'foot-scale-vert-incr':('Foot height','flatter','taller'),'foot-trans-forward':('Foot position (back/forward)','back','forward'),
'foot-scale-depth-incr':('Foot length','shorter','longer'),'foot-scale-incr':('Foot size','smaller','larger'),'foot-trans-up':('Foot position (up/down)','down','up'),'measure-ankle-circ-incr':('Ankle girth','thinner','thicker'),
'forehead-temple-incr':('Temples','narrower','wider'),'forehead-trans-forward':('Forehead slope','back','forward'),'forehead-scale-vert-incr':('Forehead height','shorter','taller'),'forehead-nubian-incr':('Forehead bulge','flatter','rounder'),
'hand-trans-out':('Hand position','in','out'),'hand-fingers-length-incr':('Finger length','shorter','longer'),'hand-scale-incr':('Hand size','smaller','larger'),'hand-fingers-diameter-incr':('Finger thickness','thinner','thicker'),
'hand-fingers-distance-incr':('Finger spread','closer','wider'),'measure-wrist-circ-incr':('Wrist girth','thinner','thicker'),
'head-angle-out':('Head tilt','in','out'),'head-scale-vert-incr':('Head height','shorter','taller'),'head-trans-forward':('Head position (back/forward)','back','forward'),'head-trans-up':('Head position (down/up)','down','up'),
'head-fat-incr':('Face fat','leaner','fuller'),'head-trans-out':('Head position (side)','left','right'),'head-back-scale-depth-incr':('Back of skull','flatter','rounder'),'head-age-incr':('Facial age','younger','older'),
'head-scale-depth-incr':('Head depth','shallower','deeper'),'head-scale-horiz-incr':('Head width','narrower','wider'),
'hip-trans-out':('Hip shift (side)','left','right'),'hip-scale-horiz-incr':('Hip width','narrower','wider'),'hip-scale-depth-incr':('Hip depth','shallower','deeper'),'hip-waist-up':('Waistline height','lower','higher'),
'hip-trans-forward':('Hip position (back/forward)','back','forward'),'hip-scale-vert-incr':('Hip height (scale)','shorter','taller'),'hip-trans-up':('Hip position (down/up)','down','up'),
'measure-calf-circ-incr':('Calf girth','thinner','thicker'),'measure-lowerleg-height-incr':('Shin length','shorter','longer'),'upperleg-fat-incr':('Thigh fat','leaner','fatter'),'lowerleg-muscle-incr':('Calf muscle','less','more'),
'leg-valgus-incr':('Knock-knee / bow-leg','bow-legged','knock-kneed'),'lowerleg-scale-depth-incr':('Calf depth','thinner','deeper'),'lowerleg-scale-vert-incr':('Lower leg length (scale)','shorter','longer'),
'upperleg-scale-depth-incr':('Thigh depth','thinner','deeper'),'upperleg-scale-horiz-incr':('Thigh width','narrower','wider'),'upperlegs-height-incr':('Upper leg length','shorter','longer'),
'lowerleg-fat-incr':('Calf fat','leaner','fatter'),'lowerleg-scale-horiz-incr':('Calf width','narrower','wider'),'lowerlegs-height-incr':('Lower leg length','shorter','longer'),
'measure-upperleg-height-incr':('Thigh length','shorter','longer'),'upperleg-muscle-incr':('Thigh muscle','less','more'),'measure-knee-circ-incr':('Knee girth','thinner','thicker'),
'measure-thigh-circ-incr':('Thigh girth','thinner','thicker'),'upperleg-scale-vert-incr':('Thigh length (scale)','shorter','longer'),
'mouth-lowerlip-height-incr':('Lower lip height','thinner','taller'),'mouth-scale-horiz-incr':('Mouth width','narrower','wider'),'mouth-cupidsbow-incr':("Cupid's bow",'flatter','sharper'),
'mouth-laugh-lines-out':('Laugh lines','softer','deeper'),'mouth-scale-depth-incr':('Mouth depth','flatter','fuller'),'mouth-lowerlip-volume-incr':('Lower lip volume','thinner','fuller'),
'mouth-angles-up':('Mouth corners','down','up'),'mouth-upperlip-ext-up':('Upper lip edges','down','up'),'mouth-lowerlip-width-incr':('Lower lip width','narrower','wider'),
'mouth-trans-forward':('Mouth position (back/forward)','back','forward'),'mouth-upperlip-width-incr':('Upper lip width','narrower','wider'),'mouth-scale-vert-incr':('Mouth height','shorter','taller'),
'mouth-dimples-out':('Dimples','none','deeper'),'mouth-upperlip-height-incr':('Upper lip height','thinner','taller'),'mouth-upperlip-volume-incr':('Upper lip volume','thinner','fuller'),
'mouth-cupidsbow-width-incr':("Cupid's bow width",'narrower','wider'),'mouth-lowerlip-ext-up':('Lower lip edges','down','up'),'mouth-upperlip-middle-up':('Upper lip centre','down','up'),
'mouth-trans-up':('Mouth height on face','lower','higher'),'mouth-trans-out':('Mouth shift (side)','left','right'),'mouth-lowerlip-middle-up':('Lower lip centre','down','up'),'mouth-philtrum-volume-incr':('Philtrum (lip groove)','flatter','deeper'),
'measure-neck-circ-incr':('Neck girth','thinner','thicker'),'measure-neck-height-incr':('Neck length','shorter','longer'),'neck-scale-depth-incr':('Neck depth','thinner','deeper'),'neck-trans-forward':('Neck position (back/forward)','back','forward'),
'neck-double-incr':('Double chin','none','more'),'neck-trans-out':('Neck shift (side)','left','right'),'neck-back-scale-depth-incr':('Nape (back of neck)','flatter','fuller'),'neck-scale-horiz-incr':('Neck width','narrower','wider'),
'neck-scale-vert-incr':('Neck height (scale)','shorter','taller'),'neck-trans-up':('Neck position (down/up)','down','up'),
'nose-nostrils-angle-up':('Nostril angle','down','up'),'nose-flaring-incr':('Nostril flare','less','more'),'nose-curve-convex':('Nose profile','concave','convex'),'nose-scale-depth-incr':('Nose projection','flatter','longer'),
'nose-scale-vert-incr':('Nose length','shorter','longer'),'nose-point-width-incr':('Nose tip width','narrower','wider'),'nose-scale-horiz-incr':('Nose width','narrower','wider'),'nose-width1-incr':('Nose bridge width (top)','narrower','wider'),
'nose-width2-incr':('Nose bridge width (middle)','narrower','wider'),'nose-width3-incr':('Nose width (lower)','narrower','wider'),'nose-trans-forward':('Nose position (back/forward)','back','forward'),'nose-trans-up':('Nose height on face','lower','higher'),
'nose-hump-incr':('Nose hump','straighter','more hump'),'nose-nostrils-width-incr':('Nostril width','narrower','wider'),'nose-trans-out':('Nose shift (side)','left','right'),'nose-greek-incr':('Greek nose (straight bridge)','less','more'),
'nose-point-up':('Nose tip','down','up'),'nose-septumangle-incr':('Septum angle','down','up'),'nose-base-up':('Nose base','lower','higher'),'nose-compression-uncompress':('Nose compression','compressed','relaxed'),'nose-volume-incr':('Nose size','smaller','larger'),
'bulge-incr':('Crotch bulge','less','more'),'pelvis-tone-incr':('Pelvis & glute tone','softer','firmer'),'stomach-pregnant-incr':('Pregnancy','flatter','more'),'stomach-navel-out':('Navel','inny','outy'),
'stomach-navel-up':('Navel height','lower','higher'),'stomach-tone-incr':('Stomach tone','softer','firmer'),'torso-trans-forward':('Torso position (back/forward)','back','forward'),'torso-muscle-pectoral-incr':('Pectorals','smaller','bigger'),
'measure-underbust-circ-incr':('Underbust / ribcage girth','smaller','larger'),'torso-scale-horiz-incr':('Torso width','narrower','wider'),'torso-scale-depth-incr':('Torso depth','shallower','deeper'),
'measure-napetowaist-dist-incr':('Back length (nape to waist)','shorter','longer'),'measure-waisttohip-dist-incr':('Waist-to-hip length','shorter','longer'),'measure-shoulder-dist-incr':('Shoulder width','narrower','wider'),
'measure-hips-circ-incr':('Hip girth','smaller','larger'),'torso-vshape-incr':('V-shape (shoulders vs waist)','less','more'),'torso-trans-up':('Torso position (down/up)','down','up'),'torso-muscle-dorsi-incr':('Lats (back width)','smaller','bigger'),
'measure-waist-circ-incr':('Waist girth (Anny)','smaller','larger'),'measure-frontchest-dist-incr':('Front chest width','narrower','wider'),'torso-scale-vert-incr':('Torso height (scale)','shorter','taller'),
'measure-bust-circ-incr':('Bust girth','smaller','larger'),'torso-trans-out':('Torso shift (side)','left','right')}
G=[('Torso',r'^(torso|measure-(napetowaist|waisttohip|shoulder|waist|frontchest|underbust))|^stomach|^bulge'),('Breast',r'^(breast|nipple)|measure-bust'),('Hips & buttocks',r'^(hip|buttocks|pelvis)|measure-hips'),
('Legs',r'leg|measure-(thigh|knee|calf|upperleg|lowerleg)'),('Feet',r'foot|ankle'),('Arms',r'arm'),('Hands',r'hand|wrist'),('Neck',r'neck'),('Head shape',r'^head|^forehead'),('Eyes & brows',r'^eye'),('Nose',r'^nose'),('Mouth & lips',r'^mouth'),('Cheeks, chin & jaw',r'^(cheek|chin)'),('Ears',r'^ear')]
out=[];seen=set()
for k in L:
    base=re.sub(r'^[lr]-','',k)
    if base in seen:continue
    seen.add(base);keys=[x for x in (('l-'+base,'r-'+base) if k[:2] in ('l-','r-') else (k,)) if x in L]
    lab,neg,pos=O[base];grp=next(g for g,r in G if re.search(r,base))
    out.append({'label':lab,'keys':keys,'group':grp,'neg':neg,'pos':pos})
order=[g for g,_ in G];out.sort(key=lambda e:order.index(e['group']))
print(len(out),'sliders;',sum(len(e['keys'])==2 for e in out),'symmetric pairs; groups',{g:sum(e['group']==g for e in out) for g in order})
json.dump(out,open('sec_names.json','w'))
