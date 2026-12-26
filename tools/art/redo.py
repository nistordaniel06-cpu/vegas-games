#!/usr/bin/env python3
"""r37.12: the old slots get their own symbols, a drawn name on the cover, a background and a slim frame. python3 tools/art/redo.py <folder with pgNN.png> [ids...]
The covers of before are read from git (they have no name on them), so the script can run again."""
import sys,json,os,subprocess; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); T=sys.argv[1].rstrip('/')+'/'; H=os.path.dirname(os.path.abspath(__file__))
exec(open(H+'/pack.py').read().split("m=json.load(open(D+'manifest.json')); logos=[]")[0].replace("C=json.load(open(sys.argv[1])); T=sys.argv[2].rstrip('/')+'/'",""))
def whole(im,c,r,i,gap=False,lim=75):
    """one symbol cut only by the outline: nothing inside it is taken for the sheet (violet stones, ice, dark fruits)"""
    h,w=im.shape[:2]; y0,x0=i//c*h//r,i%c*w//c; q=im[y0:y0+h//r,x0:x0+w//c]; bg=np.median(im[:12].reshape(-1,3),axis=0); f=q.astype(np.float32); z=np.linalg.norm(f-bg,axis=2)<lim
    n,l,st,_=cv2.connectedComponentsWithStats(z.astype(np.uint8),connectivity=4); edge=set(np.unique(np.concatenate([l[0],l[-1],l[:,0],l[:,-1]])))-{0}; fg=nd.binary_fill_holes(nd.binary_opening(~np.isin(l,list(edge)),iterations=2)); n,l,st,_=cv2.connectedComponentsWithStats(fg.astype(np.uint8)); fg=l==1+st[1:,4].argmax()
    if gap: n,l,st,_=cv2.connectedComponentsWithStats((fg&(np.linalg.norm(f-bg,axis=2)<60)).astype(np.uint8)); fg&=~nd.binary_dilation(np.isin(l,[k for k in range(1,n) if st[k,4]>700]),iterations=2)   # a real gap, as between two stalks
    core=nd.binary_erosion(fg,iterations=5); idx=nd.distance_transform_edt(~core,return_distances=False,return_indices=True); col=np.where(core[...,None],q,q[idx[0],idx[1]]); a=np.clip((cv2.GaussianBlur(nd.binary_erosion(fg,iterations=2).astype(np.float32),(0,0),1.1)-.12)/.76,0,1)
    o=np.dstack([col,(a*255).astype(np.uint8)]); ys,xs=np.where(a>.05); return o[ys.min():ys.max()+1,xs.min():xs.max()+1]
C=json.load(open(H+'/redo.json')); m=json.load(open(D+'manifest.json')); BASE='5fb7f4a'; boards=json.loads(subprocess.check_output(['node','-e',"import('"+os.path.abspath(R)+"/js/v2/index.js').then(({RULES})=>console.log(JSON.stringify(Object.fromEntries(Object.entries(RULES).map(([k,d])=>[k,[d.board.reels,d.board.rows]])))))"])); prev=[]
def add(f):
    r=os.path.relpath(f,R)
    if r not in m['files']: m['files'].append(r)
names={}
for pg,ids in C['logos']:
    im=page(pg)
    if im is None: continue
    k=key(im); bg=np.median(im[:12].reshape(-1,3),axis=0); k[np.linalg.norm(im.astype(np.float32)-bg,axis=2)<80,3]=0; f=cleanpink if bg[1]<140 else clean
    for g,o in zip(ids.split(),cells(k,2,2)): names[g]=f(o)
for g,(pg,c,r,syms,st,dark,*sheet) in C['games'].items():
    im=page(pg)
    if im is None or len(sys.argv)>2 and g not in sys.argv[2:]: continue
    G=D+g+'/'; os.makedirs(G+'symbols',exist_ok=True); row=[]
    if g=='big-catch-reels':   # the truck gets a plain grille: no badge that could look like a car maker's
        z=im[:im.shape[0]//2,:im.shape[1]//5]; T_=C['badge']
        x_,y_,w_,h_=T_; k_=np.zeros(z.shape[:2],np.uint8); cv2.ellipse(k_,(x_+w_//2,y_+h_//2),(w_//2+4,h_//2+4),0,0,360,255,-1); im[:im.shape[0]//2,:im.shape[1]//5]=cv2.inpaint(z,k_,5,cv2.INPAINT_TELEA)
    for i,(n,o) in enumerate(zip(syms.split(),cells(key(im),c,r))):
        q=square(whole(im,c,r,i,n in('cherry','m-owl','v-chest','m-lantern')) if n in C['whole'].get(g,'').split() else (cleanpink if sheet else clean)(o),256)
        if n[0]!='_': W(G+'symbols/'+n+'.webp',q,88); add(G+'symbols/'+n+'.webp'); row.append(q)
    cv=cv2.imdecode(np.frombuffer(subprocess.check_output(['git','-C',H,'show',f'{BASE}:demo-app/assets/slots/{g}/cover.webp']),np.uint8),1); cv=cv2.resize(cv,(960,1280),interpolation=cv2.INTER_CUBIC)
    W(G+'cover.webp',cover(cv,names[g],dark),80); W(G+'logo.webp',fit(names[g],520,240),86); add(G+'logo.webp')
    W(G+'background.webp',cv2.resize(edges(cv,1080,1920,.8),(810,1440),interpolation=cv2.INTER_AREA),76); add(G+'background.webp'); W(G+'background-wide.webp',edges(cv,1600,900,.7),76); add(G+'background-wide.webp')
    f,meta=frame(*boards[g],st); W(G+'frame.webp',f,82); add(G+'frame.webp'); m['frames'][g]=meta
    row+=[np.zeros((256,256,4),np.uint8)]*(14-len(row)); prev.append(np.hstack([on(cv2.resize(x,(150,150)),(40,20,20) if j%2 else (185,185,185)) for j,x in enumerate(row)]+[cv2.resize(cv2.imread(G+'cover.webp')[180:560],(166,150)),cv2.resize(cv2.imread(G+'background.webp'),(84,150))]))
json.dump(m,open(D+'manifest.json','w'),indent=1,ensure_ascii=False); open(D+'manifest.json','a').write('\n'); cv2.imwrite(T+'redo.jpg',np.vstack(prev))
