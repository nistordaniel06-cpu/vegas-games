#!/usr/bin/env python3
"""Art of a slot pack from pages exported from Canva: python3 tools/art/pack.py tools/art/<pack>.json <folder with pgNN.png>
Writes symbols, names, covers, backgrounds and frames into demo-app/assets/slots and lists them in manifest.json. Then run tools/light-art.py."""
import sys,json,os,glob; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from chroma import *
R=os.path.dirname(os.path.abspath(__file__))+'/../../demo-app/'; D=R+'assets/slots/'; C=json.load(open(sys.argv[1])); T=sys.argv[2].rstrip('/')+'/'
W=lambda p,im,q:cv2.imwrite(p,im,[cv2.IMWRITE_WEBP_QUALITY,q]); page=lambda n:cv2.imread(f'{T}pg{n}.png'); pv=[]
on=lambda q,b:(q[...,:3]*(q[...,3:]/255)+np.array(b)*(1-q[...,3:]/255)).astype(np.uint8)
def edges(c,w,h,part,z=1.25):   # the sides of the cover become the sides of the screen, the middle fades to dark
    s=h/(part*c.shape[0]); b=cv2.resize(c[:int(part*c.shape[0])],None,fx=s,fy=s,interpolation=cv2.INTER_CUBIC); half=w//2; o=np.hstack([b[:,:half],b[:,-(w-half):]]).astype(np.float32)
    soft=cv2.GaussianBlur(o,(0,0),w*.03); x=np.abs(np.linspace(-1,1,w)); k=np.clip((x-.45)/.5,0,1)[None,:,None]; o=cv2.resize(o,(w,h)); soft=cv2.resize(soft,(w,h)); y=np.linspace(0,1,h)[:,None,None]
    return np.clip((soft*(1-k)+o*k)*(.16+.62*k**1.3)*z*(1-.25*np.abs(y-.35)),0,255).astype(np.uint8)
PAL={'marble':((255,232,160),(190,136,40),(214,218,232)),'ruby':((255,226,150),(196,130,30),(120,14,28)),'silver':((250,252,255),(140,155,185),(24,48,110)),'green':((255,224,150),(170,116,36),(12,74,42)),'bulb':((255,228,150),(190,124,26),(96,10,26)),'wood':((250,210,130),(168,108,34),(92,48,20)),'violet':((255,226,150),(190,128,36),(70,24,128)),'chrome':((255,255,255),(150,156,166),(150,16,26)),'fire':((255,190,90),(190,70,10),(40,12,6)),'candy':((255,240,250),(236,96,170),(255,150,205))}
GEM={'marble':((210,240,255),(30,110,230)),'ruby':((255,190,190),(200,10,30)),'silver':((230,240,255),(40,90,220)),'green':((210,255,220),(10,140,70)),'bulb':((255,255,235),(255,190,70)),'wood':((255,236,170),(200,140,40)),'violet':((250,220,255),(140,40,220)),'chrome':((255,210,210),(210,20,30)),'fire':((255,230,150),(230,80,0)),'candy':((255,245,180),(255,190,40))}
DOT={'candy':(96,16,(255,255,255),(255,225,120)),'bulb':(74,21,(255,255,235),(255,190,70)),'chrome':(150,10,(255,255,255),(170,176,188)),'fire':(200,14,(255,240,190),(255,120,20)),'silver':(120,11,(255,255,255),(120,170,255)),'violet':(170,17,(255,225,255),(150,70,230)),'green':(170,12,(255,250,220),(214,160,60))}
def frame(c,r,st):   # a metal band seen from the front, light from the top left
    win=c/(r*1.017); iw,ih=1000,1000/win; b=112; TW,TH=int(iw+2*b),int(ih+2*b); Y,X=np.mgrid[0:TH,0:TW].astype(np.float32); d=np.minimum.reduce([X,Y,TW-1-X,TH-1-Y]); t=d/b
    hi,md,inl=[np.array(v,np.float32) for v in PAL[st]]; bev=np.where((t<.28)|(t>.72),1,0); u=np.where(t<.28,t/.28,np.where(t>.72,(t-.72)/.28,0)); ridge=np.sin(np.pi*np.clip(u,0,1)); tl=np.where((d==X)|(d==Y),1.08,.82)
    metal=(md*(1-ridge[...,None])+hi*ridge[...,None])*tl[...,None]; mid=inl*(.75+.5*np.sin(np.pi*np.clip((t-.28)/.44,0,1)))[...,None]; im=np.where(bev[...,None]>0,metal,mid); a=np.where(d<b,255.,0)
    if st=='wood': im=np.where(bev[...,None]>0,im,im*(1+.16*np.sin((X*(d==Y)+Y*(d==X))*.11+np.sin(X*.02+Y*.03)*3))[...,None])
    def disc(cx,cy,rad,c0,c1):
        q=np.hypot(X-cx,Y-cy)/rad; h=np.clip(1-np.hypot(X-cx+rad*.3,Y-cy+rad*.35)/rad,0,1); k=np.clip((1-q)*rad/1.5,0,1)[...,None]; im[:]=im*(1-k)+(np.array(c1)*(1-h[...,None])+np.array(c0)*h[...,None])*k
    if st in DOT:
        stp,rad,c0,c1=DOT[st]
        for n,L,vert in((int((TW-2*b)/stp),TW,0),(int((TH-2*b)/stp),TH,1)):
            for i in range(n):
                q=b+(L-2*b)*(i+.5)/n
                for e in(b/2,(TW if vert else TH)-b/2): disc(e if vert else q,q if vert else e,rad,c0,c1)
    for cx in(b*.52,TW-b*.52):
        for cy in(b*.52,TH-b*.52): disc(cx,cy,b*.5,tuple(hi),tuple(md)); disc(cx,cy,b*.36,*GEM[st])
    o=np.dstack([im[...,::-1],a]); f=900/TW; o=np.clip(cv2.resize(o,(900,int(round(TH*f))),interpolation=cv2.INTER_AREA),0,255).astype(np.uint8)
    return o,{x:round(v,4) for x,v in dict(aspect=TW/TH,win=win,pl=b/TW,pr=b/TW,pt=b/TW,pb=b/TW,it=b/TH,ib=b/TH,il=b/TW,ir=b/TW).items()}
def cover(c,logo,rgb):   # the name of the game over the dark lower part, a thin gold line around
    c=cv2.resize(c,(960,1280),interpolation=cv2.INTER_AREA).astype(np.float32); y=np.linspace(0,1,1280)[:,None,None]; k=np.clip((y-.55)/.2,0,1)*.8+np.clip((y-.75)/.25,0,1)*.2; c=c*(1-k)+np.array(rgb[::-1])*k
    q=fit(logo,760,500); a=q[...,3]/255.; x0,y0=100,1280-44-500; sh=cv2.GaussianBlur(np.pad(a,((40,40),(40,40))),(0,0),12)[40-12:540-12,40:800]*.75; Z=c[y0:y0+500,x0:x0+760]; Z*=1-sh[...,None]; Z[:]=Z*(1-a[...,None])+q[...,:3]*a[...,None]
    cv2.rectangle(c,(3,3),(956,1276),(74,184,243),6); return cv2.resize(np.clip(c,0,255).astype(np.uint8),(420,560),interpolation=cv2.INTER_AREA)
m=json.load(open(D+'manifest.json')); logos=[]
for L in (C['logos'] if isinstance(C.get('logos'),list) else [C['logos']] if C.get('logos') else []):
    im=page(L['page']); k=key(im); bg=np.median(im[:12].reshape(-1,3),axis=0); z=nd.binary_dilation(np.linalg.norm(im.astype(np.float32)-bg,axis=2)<95,iterations=2); k[z,3]=0; logos+=[clean(o) for o in cells(k,*L['grid'])]
for i,(g,c) in enumerate(C['games'].items()):
    os.makedirs(D+g+'/symbols',exist_ok=True); row=[]
    sheet=page(c['page']); cut=cells(key(sheet),*c['grid']); place=list(PLACE)
    for nm,o,xy in zip(c['symbols'].split(),cut,place):
        if nm in c.get('gaps',[]): o=gaps(o)
        if nm in c.get('solidtop',[]): f=solid(o,sheet,xy); t=int(o.shape[0]*.56); o=np.vstack([f[:t],o[t:]])
        q=dice(o,len(row)+1) if c.get('dice') else square((cleanpink if c.get('sheet')=='magenta' else clean)(noglow(o) if nm in c.get('noglow',[]) else o),256) if nm not in c.get('solid',[]) else square(solid(o,sheet,xy),256); row.append(q)
        if nm[0]!='_': W(D+g+'/symbols/'+nm+'.webp',q,88)
    row+=[np.zeros((256,256,4),np.uint8)]*(12-len(row)); pv.append(np.hstack([on(cv2.resize(x,(160,160)),(25,20,30) if j%2 else (170,170,170)) for j,x in enumerate(row)]))
    W(D+g+'/logo.webp',fit(logos[c.get('logo',i)],520,240),86); cv=page(c['cover']); W(D+g+'/cover.webp',cover(cv,logos[c.get('logo',i)],c['dark']),76)
    W(D+g+'/background.webp',cv2.resize(edges(cv,1080,1920,.7),(810,1440),interpolation=cv2.INTER_AREA),76); W(D+g+'/background-wide.webp',edges(cv,1600,900,.62),76)
    f,meta=frame(*c['board'],c['frame']); W(D+g+'/frame.webp',f,82); m['frames'][g]=meta
    for f in sorted(glob.glob(D+g+'/**/*.webp',recursive=True)):
        rel='assets/slots/'+os.path.relpath(f,D)
        if rel not in m['files']: m['files'].append(rel)
json.dump(m,open(D+'manifest.json','w'),indent=1,ensure_ascii=False); open(D+'manifest.json','a').write('\n'); cv2.imwrite(T+'symbols.jpg',np.vstack(pv))
cv2.imwrite(T+'covers.jpg',np.hstack([np.hstack([cv2.imread(D+g+'/cover.webp'),cv2.resize(cv2.imread(D+g+'/background.webp'),(315,560))]) for g in C['games']]))
