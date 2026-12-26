#!/usr/bin/env python3
"""Vegas Last Midnight: the comets, the masked host and the picture of the free spins, after pack.py. python3 tools/art/last-midnight.py <folder with pgNN.png>"""
import sys,json,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from chroma import *
D=os.path.dirname(os.path.abspath(__file__))+'/../../demo-app/assets/slots/'; G='vegas-last-midnight/'; T=sys.argv[1].rstrip('/')+'/'; m=json.load(open(D+'manifest.json'))
def W(n,im,q):
    cv2.imwrite(D+G+n,im,[cv2.IMWRITE_WEBP_QUALITY,q]); r='assets/slots/'+G+n
    if r not in m['files']: m['files'].append(r)
for nm,o in zip('lmorb lmorb-teal lmorb-blue lmorb-silver lmorb-fire _ lmorb-gold lmorb-diamond'.split(),cells(key(cv2.imread(T+'pg40.png')),4,2)):
    if nm!='_': W('symbols/'+nm+'.webp',square(cleanpink(o),256,.98),88)
o=cells(key(cv2.imread(T+'pg38.png')),1,1)[0]; W('lord.webp',fit(cleanpink(o),503,900),86)
k=cells(key(cv2.imread(T+'pg41.png')),1,1)[0]; wide=[np.ptp(np.where(r>40)[0]) if (r>40).any() else 0 for r in k[...,3]]; y=next(i for i,v in enumerate(wide) if v>.5*k.shape[1]); k=k[y+6:]   # in the game the name has no clock: it would cover the mask
W('logo.webp',fit(cleanpink(k),520,240),86)
W('free.webp',cv2.resize(cv2.imread(T+'pg43.png'),(720,1280),interpolation=cv2.INTER_AREA),78)
json.dump(m,open(D+'manifest.json','w'),indent=1,ensure_ascii=False); open(D+'manifest.json','a').write('\n')
