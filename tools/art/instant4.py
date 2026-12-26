#!/usr/bin/env python3
"""r37.16: new covers, scenes and props of the 13 instant games and the three table covers (Canva design DAHexd7I8IY pages 98-127).
python3 tools/art/instant4.py <folder with pgNN.png>"""
import sys,cv2,os,numpy as np
T=sys.argv[1].rstrip('/')+'/'; A=os.path.dirname(os.path.abspath(__file__))+'/../../demo-app/assets/'
W=lambda p,im,q:cv2.imwrite(A+p,im,[cv2.IMWRITE_WEBP_QUALITY,q])
R=lambda n:cv2.imread(T+f'pg{n}.png')
S=lambda im,w,h:cv2.resize(im,(w,h),interpolation=cv2.INTER_AREA)
for n,g in zip(range(98,111),'crash mines plinko jacks deuces keno hilo dice dice3 tcp scratch bingo dt'.split()): W(f'tables/{g}-cover.webp',S(R(n),420,560),80)
for n,g in zip(range(111,122),'jacks deuces keno hilo dice dice3 tcp scratch bingo crash dt'.split()): W(f'instant/{g}-scene.webp',S(R(n),720,1280),74)
for n,g in zip([125,126,127,129,130,131],'roulette blackjack poker baccarat choldem wheelshow'.split()):
    if os.path.exists(T+f'pg{n}.png'): W(f'tables/{g}-cover.webp',S(R(n),420,560),80)
if os.path.exists(T+'pg128.png'): W('instant/plinko-scene.webp',S(R(128),900,1200),76)
def cut(im):   # objects on flat black: everything black that touches the edge becomes transparent, glows keep a soft edge
    g=im.max(2); m=(g<14).astype(np.uint8); n,l=cv2.connectedComponents(m); out=(l==l[2,2])&(m>0); a=np.where(out,0,255).astype(np.uint8)
    near=cv2.dilate(out.astype(np.uint8),np.ones((41,41)))>0; a=np.where(near&~out,np.minimum(255,g.astype(int)*3),a).astype(np.uint8); return np.dstack([im,cv2.GaussianBlur(a,(3,3),0)])
def box(im):
    n,l,st,_=cv2.connectedComponentsWithStats((im[...,3]>40).astype(np.uint8)); k=1+int(np.argmax(st[1:,4])); keep=cv2.dilate((l==k).astype(np.uint8),np.ones((9,9))); im=im.copy(); im[...,3]=np.where(keep>0,im[...,3],0)
    ys,xs=np.where(im[...,3]>40); return im[ys.min():ys.max()+1,xs.min():xs.max()+1]
P=R(122); h=P.shape[0]//2
for (y,x),k in zip([(0,0),(0,1),(1,0),(1,1)],['dragon','tiger','bomb','gem']): b=box(cut(P[y*h:y*h+h,x*h:x*h+h])); s=300/max(b.shape[:2]); W(f'instant/p-{k}.webp',S(b,int(b.shape[1]*s),int(b.shape[0]*s)),84)
D=R(116); W('instant/dice3-dome.webp',S(D[:int(D.shape[0]*.3)],900,int(900*.3*D.shape[0]/D.shape[1])),80)
P=R(123); h=P.shape[0]//2
for (y,x),k in zip([(0,0),(0,1),(1,0),(1,1)],['tile','gem','bomb','gold']):
    q=P[y*h:y*h+h,x*h:x*h+h]; m=q.max(2)>26; m=cv2.morphologyEx(m.astype(np.uint8),cv2.MORPH_OPEN,np.ones((9,9))); ys,xs=np.where(m>0); W(f'instant/t-{k}.webp',S(q[ys.min():ys.max()+1,xs.min():xs.max()+1],160,160),84)
P=R(124); H_,W_=P.shape[:2]
for i,k in enumerate('JQK'):
    c=P[int(H_*.075):int(H_*.925),int(W_*(.045+.3165*i)):int(W_*(.045+.3165*i))+int(W_*.277)]; W(f'tables/court-{k}.webp',S(c,240,int(240*c.shape[0]/c.shape[1])),80)
