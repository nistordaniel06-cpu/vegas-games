# Small covers (210×280) and backgrounds (405×720) for the light mode. Run after adding a slot: python3 tools/light-art.py
import cv2,glob,json,os
R=os.path.dirname(os.path.abspath(__file__))+'/../demo-app/'; M=R+'assets/slots/manifest.json'; m=json.load(open(M)); n=0
for name,size,q in(('cover',(210,280),70),('background',(405,720),62)):
    for f in glob.glob(R+f'assets/slots/*/{name}.webp'):
        o=f[:-5]+'-s.webp'; cv2.imwrite(o,cv2.resize(cv2.imread(f),size,interpolation=cv2.INTER_AREA),[cv2.IMWRITE_WEBP_QUALITY,q]); r=os.path.relpath(o,R); n+=1
        if r not in m['files']: m['files'].append(r)
json.dump(m,open(M,'w'),indent=1,ensure_ascii=False); open(M,'a').write('\n'); print(n,'small pictures')
