#!/usr/bin/env python3
"""r37.14: covers and backgrounds of Dragon Tiger, three cards, scratch, bingo and the six tickets. python3 tools/art/instant3.py <folder with pgNN.png>"""
import sys,cv2,os
T=sys.argv[1].rstrip('/')+'/'; A=os.path.dirname(os.path.abspath(__file__))+'/../../demo-app/assets/'
for pg,g in zip(range(88,92),'dt tcp scratch bingo'.split()):
    im=cv2.imread(T+f'pg{pg}.png'); cv2.imwrite(A+f'tables/{g}-cover.webp',cv2.resize(im,(420,560),interpolation=cv2.INTER_AREA),[cv2.IMWRITE_WEBP_QUALITY,82])
    b=cv2.resize(im,(300,400),interpolation=cv2.INTER_AREA); b=cv2.GaussianBlur(b,(0,0),16); b=cv2.convertScaleAbs(b,alpha=.42); cv2.imwrite(A+f'instant/{g}-bg.webp',cv2.resize(b[:,28:253],(540,960),interpolation=cv2.INTER_CUBIC),[cv2.IMWRITE_WEBP_QUALITY,70])
for pg,g in zip(range(92,98),'fruit clover egypt pirate diamond royal'.split()): cv2.imwrite(A+f'instant/ticket-{g}.webp',cv2.resize(cv2.imread(T+f'pg{pg}.png'),(640,640),interpolation=cv2.INTER_AREA),[cv2.IMWRITE_WEBP_QUALITY,78])
