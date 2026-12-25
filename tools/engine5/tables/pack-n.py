#!/usr/bin/env python3
"""r37.07 pack N: the first prize tables (weights and prices are then set by csim/calibrate-packn.py)"""
import json,os
M=os.path.dirname(os.path.abspath(__file__))+'/../../../demo-app/js/engine5/math/'
def P(n,t,k): return {s:dict(zip(k,p)) for s,p in zip(n,t)}
SCALE={'vegas-mask-thief-20':1.5,'vegas-tower-climb-20':1.4,'vegas-mine-cart-20':1.6,'vegas-gold-magnet-25':1.3,'vegas-treasure-dig-25':1.4}; nice=lambda v:round(v) if v<50 else round(v/5)*5 if v<500 else round(v/50)*50
def go(id,ev,title,R,Y,lines,n,extra,pays,W,**x):
    d=dict(id=id,version=1,evaluator=ev,family='classic',title=title,board=dict(reels=R,rows=Y),lines=lines,symbols={**{s:'low' if i<len(n)//2 else 'high' for i,s in enumerate(n)},**extra},weights=W,paytable=pays); d.update(x); k=SCALE.get(id,1); d['paytable']={a:{c:nice(v*k) for c,v in b.items()} for a,b in pays.items()}; d['maxWin']=5000; d['gamble']=True; d['rtp']=dict(target=.96,scale=1); json.dump(d,open(M+id+'.json','w'),indent=1,ensure_ascii=False)
L4=json.load(open(M+'vegas-stacked-sevens-40.json'))['lineShapes'][:20]
def fs(sym,name): return dict(freeSpins=dict(trigger=dict(sym=sym,count=3),spins=10),buys=[dict(id='free',name=name,spins=10,cost=100)])
n='rwred rwgreen rworange rwviolet rwticket rwballoon rwhat rwtrumpet rwhorse rwtiger'.split(); w=dict(zip(n,[14,14,14,13,12,11,9,8,6,4.5]))
go('vegas-rolling-ways','rolling-ways','Vegas Rolling Ways',6,6,0,n,dict(rwwheel='wild',rwtent='scatter'),P(n,[(1,2,4,10),(1,2,4,10),(1,2,5,12),(1,2,5,12),(2,4,8,20),(2,5,10,25),(3,8,15,40),(4,10,20,60),(6,15,40,120),(10,30,80,300)],'3456'),dict(base=[dict(w,rwtent=1.6)]+[dict(w,rwwheel=1.4,rwtent=1.6) for _ in range(5)],free=[dict(w)]+[dict(w,rwwheel=3.1) for _ in range(5)]),waysDiv=10,wild=dict(sym='rwwheel',notFor=['rwtent']),heights=dict(base={'2':20,'3':25,'4':25,'5':18,'6':12},free={'4':30,'5':38,'6':32}),scatter=dict(sym='rwtent',pays={'3':1,'4':5,'5':20,'6':100}),cascade=dict(maxSteps=40),**fs('rwtent','10 FREE SPINS'))
n='gtshoe gtlasso gtboots gtlantern gtwhistle gtwatch gthat gtbag gtbars gtdriver'.split(); w=dict(zip(n,[14,14,14,13,12,11,9,8,6,4.5])); hi=dict(zip(n[4:],[10,10,9,8,7,6]))
q=[dict(w,gtstation=1.6) for _ in range(6)]; f=[dict(w) for _ in range(6)]
for r in(1,2,3,4): q[r]['gtstar']=1.5; f[r]['gtstar']=5.5
go('vegas-gold-train','gold-train','Vegas Gold Train',6,5,0,n,dict(gtstar='wild',gtstation='scatter'),P(n,[(2,4,8,20),(2,4,8,20),(2,5,10,25),(2,5,10,25),(3,6,15,40),(4,8,20,50),(5,12,30,80),(6,15,40,120),(8,25,80,250),(15,50,200,800)],'3456'),dict(base=q,free=f),waysDiv=36,wild=dict(sym='gtstar',notFor=['gtstation']),train=dict(p=.25,reels=[1,2,3,4],cargo=dict(hi,gtstar=15)),scatter=dict(sym='gtstation',pays={'3':1,'4':5,'5':20,'6':100}),**fs('gtstation','10 FREE SPINS'))
n='nhcone nhmushroom nhberry nhfeather nhowl nhfox nhdeer nhbear nhamulet nhfire'.split(); w=dict(zip(n,[14,14,14,13,12,11,9,8,6,4.5]))
q=[dict(w,nhmoon=1.6) for _ in range(6)]; f=[dict(w) for _ in range(6)]
for r in(1,2,3,4): q[r]['nhwolf']=1; f[r]['nhwolf']=.4
go('vegas-night-howl','night-howl','Vegas Night Howl',6,4,0,n,dict(nhwolf='wild',nhmoon='scatter'),P(n,[(2,4,8,20),(2,4,8,20),(2,5,10,25),(2,5,10,25),(3,6,15,40),(4,8,20,50),(5,12,30,80),(6,15,40,120),(8,25,80,250),(15,50,200,800)],'3456'),dict(base=q,free=f),waysDiv=50,wild=dict(sym='nhwolf',notFor=['nhmoon']),howl=dict(p=.04,count=2,reels=[1,2,3,4]),scatter=dict(sym='nhmoon',pays={'3':1,'4':5,'5':20,'6':100}),**fs('nhmoon','10 FREE SPINS'))
n='mtfan mtglove mtrose mtcandle mtkey mtring mtpearl mtclock mtpainting mtduchess'.split(); w=dict(zip(n,[15,15,14,14,12,10,9,8,5.5,4]))
q=[dict(w,mtmask=2.6) for _ in range(5)]; f=[dict(w) for _ in range(5)]
for r in(1,2,3): q[r]['mtthief']=2; f[r]['mtthief']=8
go('vegas-mask-thief-20','mask-thief','Vegas Mask Thief 20',5,3,20,n,dict(mtthief='wild',mtmask='scatter'),P(n,[(5,15,60),(5,15,60),(6,20,70),(6,20,70),(10,30,100),(15,45,150),(20,60,220),(25,80,300),(40,150,500),(80,300,1500)],'345'),dict(base=q,free=f),wild=dict(sym='mtthief',notFor=['mtmask']),scatter=dict(sym='mtmask',pays={'3':2,'4':10,'5':50}),**fs('mtmask','10 FREE SPINS'))
n='twpotion twbook twcandle twscroll twhat twwand twball twcat twwizard'.split(); w=dict(zip(n,[15,15,15,14,12,10,8,6,4]))
q=[dict(w,twdoor=2) for _ in range(5)]; f=[dict(w,twkey=4.6) for _ in range(5)]
for r in(1,2,3): q[r]['twstar']=2; f[r]['twstar']=3.6
go('vegas-tower-climb-20','tower-climb','Vegas Tower Climb 20',5,4,20,n,dict(twstar='wild',twdoor='scatter',twkey='scatter'),P(n,[(8,20,80),(8,20,80),(10,25,100),(10,25,100),(15,45,150),(20,60,220),(30,90,350),(50,180,600),(100,400,2000)],'345'),dict(base=q,free=f),lineShapes=L4,wild=dict(sym='twstar',notFor=['twdoor','twkey']),tower=dict(sym='twkey',floors=[1,2,3,5,10]),scatter=dict(sym='twdoor',pays={'3':2,'4':10,'5':50}),**fs('twdoor','10 FREE SPINS'))
val={'1':40,'2':25,'3':14,'5':10,'8':5,'10':3.5,'15':1.5,'25':.7,'50':.25}
n='mcrope mcshovel mclamp mchelmet mcpick mcamethyst mcemerald mcruby mcdiamond mcminer'.split(); w=dict(zip(n,[15,15,14,14,12,10,9,8,5.5,4])); q=[dict(w,mccart=8.5) for _ in range(5)]
for r in(1,2,3): q[r]['mchammer']=2.2
go('vegas-mine-cart-20','lock','Vegas Mine Cart 20',5,3,20,n,dict(mchammer='wild',mccart='scatter'),P(n,[(10,30,120),(10,30,120),(12,40,150),(12,40,150),(18,55,220),(25,80,320),(35,110,450),(45,150,600),(70,250,1000),(130,500,2500)],'345'),dict(base=q),wild=dict(sym='mchammer',notFor=['mccart']),trigger=dict(sym='mccart',count=5),lock=dict(spins=3,p=.078,rows=6,values=val),buys=[dict(id='bonus',name='THE MINE',cost=50)])
n='gmbolt gmcoil gmbulb gmbattery gmgear gmgauge gmrobot gmsafe gminventor'.split(); w=dict(zip(n,[15,15,15,14,12,10,8,6,4])); q=[dict(w,gmcoin=8.5) for _ in range(5)]
for r in(1,2,3): q[r]['gmatom']=2.2
go('vegas-gold-magnet-25','lock','Vegas Gold Magnet 25',5,3,25,n,dict(gmatom='wild',gmcoin='scatter'),P(n,[(10,30,120),(10,30,120),(12,40,150),(12,40,150),(18,55,220),(30,90,350),(45,140,550),(70,250,1000),(130,500,2500)],'345'),dict(base=q),wild=dict(sym='gmatom',notFor=['gmcoin']),trigger=dict(sym='gmcoin',count=5),lock=dict(spins=3,p=.055,magnet=.016,values=val),buys=[dict(id='bonus',name='THE MAGNET',cost=50)])
n='tdshell tdstarfish tdcoconut tdcrab tdanchor tdbottle tdturtle tdtoucan tdpearl tdmermaid'.split(); w=dict(zip(n,[15,15,14,14,12,10,9,8,5.5,4])); q=[dict(w,tdmap=3) for _ in range(5)]
for r in(1,2,3): q[r]['tdcompass']=2.2
go('vegas-treasure-dig-25','treasure-dig','Vegas Treasure Dig 25',5,3,25,n,dict(tdcompass='wild',tdmap='scatter'),P(n,[(10,30,120),(10,30,120),(12,40,150),(12,40,150),(18,55,220),(25,80,320),(35,110,450),(45,150,600),(70,250,1000),(130,500,2500)],'345'),dict(base=q),wild=dict(sym='tdcompass',notFor=['tdmap']),trigger=dict(sym='tdmap',count=3),dig=dict(places=15,rocks=3,p=.21,by={'3':1,'4':2,'5':5},values={'1':30,'2':26,'3':18,'5':12,'8':6,'10':4,'15':2,'25':1,'50':.4,'100':.1}),buys=[dict(id='bonus',name='THE ISLAND',cost=50)])
