#!/usr/bin/env python3
"""r37.09 packs G to J: the first prize tables of sixteen slots (weights, prizes and BUY prices are then set by tools/engine5/calibrate.mjs)"""
import json,os,sys
M=os.path.dirname(os.path.abspath(__file__))+'/../../../demo-app/js/engine5/math/'; ONLY=sys.argv[1:]
S40=json.load(open(M+'vegas-stacked-sevens-40.json'))['lineShapes']; L33=json.load(open(M+'vegas-ruby-trio-5.json'))['lineShapes']
SCALE={'vegas-chilli-rush':6.5,'vegas-plume-of-dawn':2.6,'vegas-temple-fall':1.3,'vegas-cherry-tide':3.1,'vegas-jungle-slice':2.9,'vegas-neon-pulse':3.4,'vegas-ruby-beat':1.9,'vegas-amethyst-court':1.3,'vegas-crimson-belfry':2.8,'vegas-sevens-ladder-5':2.4,'vegas-royal-fruits-20':2.4,'vegas-harbour-catch':3,'vegas-cobalt-crater':4.2,'vegas-cash-vault':1.6}
nice=lambda v:round(v,1) if v<5 else round(v) if v<50 else round(v/5)*5 if v<500 else round(v/50)*50
def go(id,ev,title,R,Y,lines,pays,extra,base,free=None,**x):
    if ONLY and id not in ONLY: return
    k=SCALE.get(id,1); f=nice if lines==0 and 'waysDiv' not in x else lambda v:max(1,nice(v)) if v<5 else nice(v); pays={a:{c:(int(q) if (q:=(f(v*k) if lines==0 and 'waysDiv' not in x else round(f(v*k)))) ==int(q) else q) for c,v in b.items()} for a,b in pays.items()} if k!=1 else pays
    n=list(pays); W=dict(base=base); W.update(free=free) if free else 0
    d=dict(id=id,version=1,evaluator=ev,family='classic',title=title,board=dict(reels=R,rows=Y),lines=lines,symbols={**{s:'low' if i<len(n)//2 else 'high' for i,s in enumerate(n) if s not in extra},**extra},weights=W,paytable=pays); d.update(x); d.setdefault('maxWin',5000); d['gamble']=True; d['rtp']=dict(target=.96,scale=1)
    json.dump(d,open(M+id+'.json','w'),indent=1,ensure_ascii=False)
def P(names,rows,k): return {s:dict(zip(k,r)) for s,r in zip(names.split(),rows)}
def reels(w,n,**per): return [{**w,**{s:v for s,(v,rs) in per.items() if r in rs}} for r in range(n)]
MID=(1,2,3); ALL=(0,1,2,3,4); W10=[15,15,14,14,12,10,9,8,5.5,4]; w=lambda names,ws=W10:dict(zip(names.split(),ws))
line10=[(5,15,60),(5,15,60),(6,20,70),(6,20,70),(10,30,100),(15,45,150),(20,60,220),(25,80,300),(40,150,500),(80,300,1500)]
def fs(sym,n=3,spins=10): return dict(trigger=dict(sym=sym,count=n),spins=spins)
def sc(sym,a,b,c): return dict(sym=sym,pays={'3':a,'4':b,'5':c})
def buy(name='10 FREE SPINS',**k): return dict(buys=[dict(id='free',name=name,cost=50,**k)])
# G
n='ctlemon ctorange ctplum ctlime ctgrape ctmelon ctpeach ctpine ctstar ctsun'
go('vegas-cherry-tide','cherry-tide','Vegas Cherry Tide',5,3,20,{'ctcherry':{'3':10,'4':25,'5':100},**P(n,line10,'345')},dict(ctboard='wild'),reels({**w(n),'ctcherry':17},5,ctboard=(2.5,MID)),tide=dict(sym='ctcherry'),wild=dict(sym='ctboard',notFor=[]))
n='jsbanana jskiwi jscoco jsmango jspapaya jsdragon jsfrog jsparrot jsjaguar'
j=[(4,10,25,50,100,200),(4,10,25,50,100,200),(5,12,30,60,120,250),(5,12,30,60,120,250),(8,20,50,100,200,400),(10,30,75,150,300,600),(15,40,100,200,400,800),(20,60,150,300,600,1200),(40,120,400,800,1500,3000)]
go('vegas-jungle-slice','jungle-slice','Vegas Jungle Slice',5,4,40,P(n,j,'345678'),dict(jsslice='wild',jstemple='scatter'),reels({**w(n,W10[:8]+[5]),'jstemple':1.8},5,jsslice=(1.6,MID)),reels(w(n,W10[:8]+[5]),5,jsslice=(7,MID)),lineShapes=S40,wild=dict(sym='jsslice',notFor=['jstemple']),scatter=sc('jstemple',2,10,50),freeSpins=fs('jstemple'))
n='npcherry nplemon nporange npplum npclover npbell npstar npseven'
go('vegas-neon-pulse','neon-pulse','Vegas Neon Pulse',3,3,5,P(n,[(4,),(5,),(5,),(8,),(12,),(20,),(40,),(150,)],'3'),{},w(n,[16,15,14,12,10,8,6,4]),lineShapes=L33,pulse=dict(x=3))
n='crlime cronion crtomato crcorn cravocado crtaco crburrito crsauce crguitar crpinata'
aw=lambda rows:P(n,rows,('8','10','12')); A8=[(.2,.5,1.5),(.2,.5,1.5),(.3,.6,2),(.3,.7,2.5),(.4,1,4),(.5,1.2,5),(.8,1.5,8),(1,2,10),(1.5,4,15),(5,12,30)]
go('vegas-chilli-rush','chilli-rush','Vegas Chilli Rush',6,5,0,aw(A8),dict(crchilli='special',crhat='scatter'),{**w(n,[13,13,13,12,11,10,9,8,7,5]),'crchilli':.8,'crhat':2.4},{**w(n,[0,0,8,14,13,12,10,9,8,5]),'crchilli':2.2},wild=dict(sym='crchilli'),burn=dict(sym='crchilli'),scatter=dict(sym='crhat',pays={'4':3,'5':5,'6':100}),freeSpins=fs('crhat',4),cascade=dict(maxSteps=40),**buy())
# H
n='rborange rblemon rbplum rbgrape rbmelon rbtrumpet rbdrum rbseven'
go('vegas-ruby-beat','ruby-beat','Vegas Ruby Beat',5,3,10,P(n,[(5,15,50),(5,15,50),(6,20,70),(8,25,90),(12,40,150),(20,70,300),(30,100,500),(80,400,2000)],'345'),dict(rbruby='wild'),reels(w(n,[15,15,14,12,10,8,7,4]),5,rbruby=(2,MID)),wild=dict(sym='rbruby',notFor=[]),beat=dict(every=4,x=2))
n='lflemon lforange lfcherry lfplum lfbell lfstar lfseven'
go('vegas-lemon-flare','lemon-flare','Vegas Lemon Flare',3,3,5,{**P(n,[(4,),(4,),(5,),(8,),(15,),(30,),(100,)],'3'),'lflit':{'3':200}},dict(lflit='wild'),{**w(n,[17,15,14,12,9,6,4]),'lflit':.9},lineShapes=L33,wild=dict(sym='lflit',notFor=[]))
n='pdlotus pdjasmine pdlily pdorchid pdjade pdamber pdcage pdpearl pdmirror pdbird'
go('vegas-plume-of-dawn','swap-free','Vegas Plume of Dawn',5,3,20,P(n,line10,'345'),dict(pdfeather='scatter',pdsun='scatter'),{**w(n),'pdsun':3.2},{**w(n),'pdfeather':1},wild=dict(sym='pdnone',notFor=[]),swap={'sym':'pdfeather','from':n.split()[:5],'to':'pdmirror','msg':'THE FEATHER CHANGES A SYMBOL!'},scatter=sc('pdsun',2,10,50),freeSpins=fs('pdsun'))
n='cctopaz ccemerald ccamber ccgarnet ccopal ccstar cccobalt'
c=[(.1,.2,.5,1,3,8),(.1,.2,.5,1,3,8),(.2,.4,.8,1.5,4,12),(.2,.4,.8,1.5,4,12),(.3,.6,1.2,2.5,8,25),(.4,.8,2,4,12,50),(.6,1.5,4,8,25,150)]
go('vegas-cobalt-crater','cobalt-crater','Vegas Cobalt Crater',7,8,0,P(n,c,('5','7','9','12','16','22')),dict(ccrock='wild',ccvolcano='scatter'),{**w(n,[17,17,15,14,12,10,8]),'ccrock':1.6,'ccvolcano':1.6},{**w(n,[17,17,15,14,12,10,8]),'ccrock':7},wild=dict(sym='ccrock',notFor=['ccvolcano']),grow={'from':5},scatter=sc('ccvolcano',1,5,20),freeSpins=fs('ccvolcano'),cascade=dict(maxSteps=40))
# I
n='accandle acfan acgoblet acletter acviolin acswan accoach acring acqueen acgem'
go('vegas-amethyst-court','tiara','Vegas Amethyst Court',5,3,0,P(n,[(4,10,25),(4,10,25),(5,12,30),(5,12,30),(8,20,50),(10,30,80),(12,40,100),(15,50,150),(25,100,300),(40,200,800)],'345'),dict(actiara='wild',acpalace='scatter'),reels({**w(n),'acpalace':2.6},5,actiara=(1.6,MID)),reels(w(n),5,actiara=(3,MID)),waysDiv=30,wild=dict(sym='actiara',notFor=['acpalace']),scatter=sc('acpalace',2,10,50),freeSpins=fs('acpalace'))
n='cbkey cbcandle cbraven cbrose cbbook cblantern cbwindow cbhour cbgargoyle cbsword'
go('vegas-crimson-belfry','belfry','Vegas Crimson Belfry',5,4,40,P(n,[(4,12,50),(4,12,50),(5,15,60),(5,15,60),(8,25,90),(12,40,140),(16,50,200),(20,70,280),(35,130,500),(70,280,1500)],'345'),dict(cbmask='wild',cbbell='scatter'),reels({**w(n),'cbbell':2},5,cbmask=(2.4,MID)),lineShapes=S40,wild=dict(sym='cbmask',notFor=['cbbell']),trigger=dict(sym='cbbell',count=3),strike=dict(times={'1':10,'2':25,'3':30,'4':22,'5':13},values={'3':30,'5':25,'8':18,'10':13,'15':8,'25':4,'50':1.5,'100':.4},by={'3':1,'4':2,'5':5}))
n='slcherry sllemon slorange slplum slmelon slbell slbar slseven'
go('vegas-sevens-ladder-5','ladder','Vegas Sevens Ladder 5',3,3,5,P(n,[(4,),(5,),(5,),(8,),(15,),(25,),(50,),(150,)],'3'),{},w(n,[16,15,14,12,10,8,6,9]),lineShapes=L33,ladder=dict(sym='slseven',pays={'4':2,'5':5,'6':15,'7':50,'8':200,'9':1000}))
n='rfcherry rflemon rforange rfplum rfgrape rfmelon rfberry rfpear rfseven'
q=reels({**w(n,[16,15,15,14,10,9,8,7,4]),'rfcoin':2.6},5,rfcrown=(2.2,MID),rfstar=(3,(0,2,4)))
go('vegas-royal-fruits-20','standard-line','Vegas Royal Fruits 20',5,3,20,P(n,[(4,12,50),(4,12,50),(4,12,50),(5,15,60),(10,30,120),(12,40,160),(15,50,200),(20,60,250),(50,250,2000)],'345'),dict(rfcrown='wild',rfstar='scatter',rfcoin='scatter'),q,wild=dict(sym='rfcrown',notFor=['rfstar','rfcoin'],expand=dict(reels=[1,2,3],mode='ifHelps')),scatter=dict(sym='rfstar',pays={'3':10}),scatters=[sc('rfcoin',2,10,50)])
# J
n='hcrope hcfloat hchook hcbucket hclantern hcring hcrod hcwheel hcboat'; v={'1':40,'2':28,'3':14,'5':10,'10':5,'15':2,'25':.8,'50':.2}
go('vegas-harbour-catch','harbour','Vegas Harbour Catch',5,3,10,P(n,[(5,12,50),(5,12,50),(5,15,60),(6,20,70),(10,30,100),(15,50,150),(20,80,250),(30,120,500),(60,250,2000)],'345'),dict(hcfish='special',hcman='wild',hclight='scatter'),{**w(n,W10[:8]+[5]),'hcfish':6,'hclight':3},{**w(n,W10[:8]+[5]),'hcfish':13,'hcman':4},wild=dict(sym='hcman',notFor=['hclight','hcfish']),fish=dict(sym='hcfish',values=v),scatter=sc('hclight',2,10,50),freeSpins=fs('hclight'),**buy())
n='tffish tfleaf tfflame tfsun tfmoon tfsnake tfjaguar tfmask'
go('vegas-temple-fall','temple-fall','Vegas Temple Fall',6,5,0,P(n,[(.2,.5,1.5),(.2,.5,1.5),(.3,.6,2),(.4,.8,3),(.5,1,4),(.8,2,8),(1.2,3,12),(3,8,25)],('8','10','12')),dict(tfpyramid='scatter'),{**w(n,[14,14,13,12,11,9,8,6]),'tfpyramid':2.4},w(n,[4,12,14,13,12,10,9,7]),wild=dict(sym='tfnone'),scatter=dict(sym='tfpyramid',pays={'4':3,'5':5,'6':100}),freeSpins=fs('tfpyramid',4),cascade=dict(maxSteps=40),**buy())
n='wsbino wscompass wscanteen wshat wszebra wsgiraffe wsantelope wsrhino wselephant'
go('vegas-wild-safari','swap-free','Vegas Wild Safari',5,4,0,P(n,[(3,8,20),(3,8,20),(4,10,25),(4,10,25),(6,18,50),(8,25,80),(10,30,100),(15,50,150),(25,100,400)],'345'),dict(wstree='wild',wscamera='scatter',wsjeep='scatter'),reels({**w(n,W10[:8]+[5]),'wsjeep':2},5,wstree=(2,MID)),reels({**w(n,W10[:8]+[5]),'wscamera':.45},5,wstree=(2,MID)),waysDiv=40,wild=dict(sym='wstree',notFor=['wsjeep','wscamera']),swap={'sym':'wscamera','from':['wszebra','wsgiraffe','wsantelope','wsrhino'],'to':'wstree','msg':'PHOTO! THE ANIMAL IS WILD NOW'},scatter=sc('wsjeep',2,10,50),freeSpins=fs('wsjeep'),**buy())
n='cvkeys cvlock cvcase cvcalc cvclip cvbars cvneck cvwatch'
go('vegas-cash-vault','cash-vault','Vegas Cash Vault',5,3,20,P(n,[(5,15,60),(5,15,60),(8,20,80),(8,25,90),(15,50,180),(25,80,300),(40,150,600),(80,300,1500)],'345'),dict(cvwheel='wild',cvgreen='scatter',cvpurple='scatter',cvred='scatter'),reels({**w(n,[15,15,14,13,11,9,7,5]),'cvgreen':1.7,'cvpurple':1.7,'cvred':1.7},5,cvwheel=(2.2,MID)),reels(w(n,[15,15,14,13,11,9,7,5]),5,cvwheel=(2.2,MID)),wild=dict(sym='cvwheel',notFor=['cvgreen','cvpurple','cvred']),trigger=dict(sym='cvred',count=3),
 vault=dict(safes=dict(green='cvgreen',purple='cvpurple',red='cvred'),green=dict(spins=10,x=3),purple=dict(spins=10),red=dict(p=.07,values={'1':36,'2':26,'3':16,'5':11,'8':6,'10':4,'15':2,'25':.8,'50':.3})),buys=[dict(id='green',name='GREEN SAFE',cost=30),dict(id='purple',name='PURPLE SAFE',cost=30),dict(id='red',name='RED SAFE',cost=30)])
