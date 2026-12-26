#!/usr/bin/env python3
"""Vegas Golden Bells 10 and 6: covers, backgrounds, names and frames; the symbols are those of Golden Bells 40. python3 tools/art/golden-bells.py <folder with pgNN.png>"""
import sys,json,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); T=sys.argv[1].rstrip('/')+'/'
src=open(os.path.dirname(os.path.abspath(__file__))+'/pack.py').read().split("m=json.load(open(D+'manifest.json')); logos=[]")[0].replace("C=json.load(open(sys.argv[1])); T=sys.argv[2].rstrip('/')+'/'","")
exec(src); m=json.load(open(D+'manifest.json'))
im=page(46); k=key(im); names=[clean(o) for o in cells(k,2,1)]
for g,pg,name,size,st,dark in(('vegas-golden-bells-10',44,names[0],(5,3),'ruby',(26,4,6)),('vegas-golden-bells-6',45,names[1],(6,4),'silver',(4,8,30))):
    os.makedirs(D+g,exist_ok=True); cv=page(pg); W(D+g+'/logo.webp',fit(name,520,240),86); W(D+g+'/cover.webp',cover(cv,name,dark),76)
    W(D+g+'/background.webp',cv2.resize(edges(cv,1080,1920,.7),(810,1440),interpolation=cv2.INTER_AREA),76); W(D+g+'/background-wide.webp',edges(cv,1600,900,.62),76)
    f,meta=frame(*size,st); W(D+g+'/frame.webp',f,82); m['frames'][g]=meta
    for x in('logo','cover','background','background-wide','frame'):
        r=f'assets/slots/{g}/{x}.webp'
        if r not in m['files']: m['files'].append(r)
json.dump(m,open(D+'manifest.json','w'),indent=1,ensure_ascii=False); open(D+'manifest.json','a').write('\n')
