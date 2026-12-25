"""Cuts symbols out of a sheet with a flat coloured background (the sheets are made in Canva)."""
import cv2, numpy as np
from scipy import ndimage as nd
def key(img, hue_tol=13):
    """soft alpha for icons on a flat coloured background; edge colours are taken from inside, so no coloured rim stays"""
    h,w=img.shape[:2]; bg=np.median(np.concatenate([img[:12].reshape(-1,3),img[-12:].reshape(-1,3),img[:,:12].reshape(-1,3),img[:,-12:].reshape(-1,3)]),axis=0)
    f=img.astype(np.float32); hsv=cv2.cvtColor(img,cv2.COLOR_BGR2HSV).astype(np.float32); bh=cv2.cvtColor(np.uint8([[bg]]),cv2.COLOR_BGR2HSV)[0,0].astype(float)
    dh=np.abs(hsv[...,0]-bh[0]); dh=np.minimum(dh,180-dh); d=np.linalg.norm(f-bg.astype(np.float32),axis=2)
    is_bg=(d<70)|((dh<hue_tol*.5)&(hsv[...,1]>bh[1]*.72)&(hsv[...,2]>40)&(d<200))
    is_bg=cv2.morphologyEx(is_bg.astype(np.uint8),cv2.MORPH_OPEN,np.ones((3,3),np.uint8))
    n,lab,st,_=cv2.connectedComponentsWithStats(is_bg,connectivity=4); keep=np.zeros(n,bool)
    for i in range(1,n): keep[i]=st[i,4]>260
    fg=~keep[lab]; fg=nd.binary_opening(fg,iterations=2); n,lab,st,_=cv2.connectedComponentsWithStats(fg.astype(np.uint8),connectivity=8)
    for i in range(1,n):
        if st[i,4]<1500: fg[lab==i]=False
    core=nd.binary_erosion(fg,iterations=3); idx=nd.distance_transform_edt(~core,return_distances=False,return_indices=True)
    col=img[idx[0],idx[1]]; out=np.where(core[...,None],img,col)
    a=cv2.GaussianBlur(nd.binary_erosion(fg,iterations=1).astype(np.float32),(0,0),1.1); a=np.clip((a-.12)/.76,0,1)
    return np.dstack([out,(a*255).astype(np.uint8)])
PLACE=[]   # where every symbol of the last cells() call was on the sheet
def cells(rgba,cols=3,rows=2):
    n,lab,st,ce=cv2.connectedComponentsWithStats((rgba[...,3]>40).astype(np.uint8),connectivity=8); h,w=rgba.shape[:2]; out=[]; PLACE.clear()
    for r in range(rows):
        for c in range(cols):
            m=np.zeros((h,w),bool)
            for i in range(1,n):
                if int(ce[i][0]*cols/w)==c and int(ce[i][1]*rows/h)==r and st[i,4]>200: m|=lab==i
            m=nd.binary_dilation(m,iterations=3); o=rgba.copy(); o[...,3]=np.where(m,o[...,3],0); ys,xs=np.where(o[...,3]>12); out.append(o[ys.min():ys.max()+1,xs.min():xs.max()+1]); PLACE.append((ys.min(),xs.min()))
    return out
def square(o,size,fill=.94):
    h,w=o.shape[:2]; s=int(max(h,w)/fill); c=np.zeros((s,s,4),np.float32); p=o.astype(np.float32); p[...,:3]*=p[...,3:]/255
    c[(s-h)//2:(s-h)//2+h,(s-w)//2:(s-w)//2+w]=p; c=cv2.resize(c,(size,size),interpolation=cv2.INTER_AREA); a=c[...,3:]; c[...,:3]=np.where(a>0,c[...,:3]*255/np.maximum(a,1e-3),0); return np.clip(c,0,255).astype(np.uint8)
def fit(o,W,H):
    h,w=o.shape[:2]; k=min(W/w,H/h); p=o.astype(np.float32); p[...,:3]*=p[...,3:]/255; p=cv2.resize(p,(round(w*k),round(h*k)),interpolation=cv2.INTER_AREA); c=np.zeros((H,W,4),np.float32); y,x=(H-p.shape[0])//2,(W-p.shape[1])//2; c[y:y+p.shape[0],x:x+p.shape[1]]=p; a=c[...,3:]; c[...,:3]=np.where(a>0,c[...,:3]*255/np.maximum(a,1e-3),0); return np.clip(c,0,255).astype(np.uint8)
def clean(o):
    """the cyan of the sheet leaves the rim and the glow"""
    f=o.astype(np.int16); a=(o[...,3]>20).astype(np.uint8); e=(a-cv2.erode(a,np.ones((11,11),np.uint8)))>0; c=np.minimum(f[...,0],f[...,1])-f[...,2]; t=e&(c>4)
    for k in(0,1): f[...,k]=np.where(t,f[...,2]+4,f[...,k])
    y=(~e)&(f[...,0]>200)&(f[...,1]>215)&(c>25); f[...,3]=np.where(y,0,f[...,3]); return np.clip(f,0,255).astype(np.uint8)
def cleanpink(o):
    """the same for a magenta sheet; small gaps inside a symbol are opened too"""
    f=o.astype(np.int16); z=(f[...,0]>140)&(f[...,2]>140)&(f[...,1]<130)&(np.abs(f[...,0]-f[...,2])<80); z=nd.binary_dilation(z&~nd.binary_opening(z,iterations=9),iterations=1); f[...,3]=np.where(z,0,f[...,3]); a=(o[...,3]>20).astype(np.uint8); e=(a-cv2.erode(a,np.ones((9,9),np.uint8)))>0; c=np.minimum(f[...,0],f[...,2])-f[...,1]; t=e&(c>12)
    f[...,0]=np.where(t,np.minimum(f[...,0],f[...,1]+10),f[...,0]); f[...,2]=np.where(t,np.minimum(f[...,2],f[...,1]+30),f[...,2]); return np.clip(f,0,255).astype(np.uint8)
def noglow(o):
    """a golden symbol with a bright halo: only the gold stays"""
    f=o[...,:3].astype(int); m=(f[...,0]<150)&(o[...,3]>40)&(f[...,2]>60)&(f[...,2]>f[...,0]+25); m=nd.binary_opening(m,iterations=1); m=nd.binary_closing(m,iterations=4); n,l,st,_=cv2.connectedComponentsWithStats(m.astype(np.uint8)); m=nd.binary_fill_holes(l==1+st[1:,4].argmax()); o=o.copy(); o[...,3]=np.clip(cv2.GaussianBlur(nd.binary_erosion(m,iterations=2).astype(np.float32),(0,0),1.1)*255,0,255).astype(np.uint8); ys,xs=np.where(m); return o[ys.min():ys.max()+1,xs.min():xs.max()+1]
def dice(o,n):
    """a blank die from the sheet with n points, drawn here so that they are always right"""
    q=square(o,512,.96).astype(np.float32); Y,X=np.mgrid[0:512,0:512].astype(np.float32); ys,xs=np.where(q[...,3]>200); x0,x1,y0,y1=xs.min(),xs.max(),ys.min(),ys.max(); cx,cy=(x0+x1)/2,(y0+y1)/2; s=(x1-x0)*.215; r=(x1-x0)*.088
    for k in {1:[4],2:[2,6],3:[2,4,6],4:[0,2,6,8],5:[0,2,4,6,8],6:[0,2,3,5,6,8]}[n]:
        px,py=cx+(k%3-1)*s,cy+(k//3-1)*s; d=np.hypot(X-px,Y-py); sh=np.clip(1-np.hypot(X-px,Y-py-r*.25)/(r*1.45),0,1)[...,None]*.75; q[...,:3]*=1-sh
        for rad,c0,c1 in((r,(120,200,255),(20,90,170)),(r*.82,(255,255,255),(196,208,222))):
            m=np.clip((rad-d)/1.6,0,1)[...,None]; t=np.clip(((X-px)+(Y-py))/(2*rad)+.5,0,1)[...,None]; q[...,:3]=q[...,:3]*(1-m)+(np.array(c0)*(1-t)+np.array(c1)*t)*m
    return cv2.resize(np.clip(q,0,255).astype(np.uint8),(256,256),interpolation=cv2.INTER_AREA)

def solid(o,im,at):
    """glass and white stones: the gaps that the cut left inside the symbol come back from the sheet (at: place of o on it)"""
    y,x=at; h,w=o.shape[:2]; src=im[y:y+h,x:x+w]; m=nd.binary_fill_holes(nd.binary_closing(np.pad(o[...,3]>40,20),iterations=9))[20:-20,20:-20]; m=nd.binary_erosion(m,iterations=2,border_value=1); z=m&(o[...,3]<250); o=o.copy(); c=src.astype(np.float32); g=c.mean(axis=2,keepdims=True); o[z]=np.dstack([np.clip(g*.75+c*.25+18,0,255),np.full((h,w),255.)])[z].astype(np.uint8); return o
def gaps(o):
    """a thin symbol with the magenta of the sheet left between its parts"""
    f=o.astype(np.int16); z=(np.minimum(f[...,0],f[...,2])-f[...,1]>45); o=o.copy(); o[...,3]=np.where(nd.binary_dilation(z,iterations=2),0,o[...,3]); return o
