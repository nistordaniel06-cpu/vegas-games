#!/usr/bin/env python3
# Calibrates the eight classic slots of r36.94: python3 calibrate-classic.py <id> [rounds] [--write] [--knob symbol]
# The weight of one symbol is moved until the return is on target; the prizes stay whole numbers.
import json,subprocess,sys,os,re,tempfile
H=os.path.dirname(os.path.abspath(__file__)); gid=sys.argv[1]; N=int(sys.argv[2]) if len(sys.argv)>2 and sys.argv[2].isdigit() else 60_000_000
F=f'{H}/../../../demo-app/js/engine5/math/{gid}.json'; d=json.load(open(F)); A=lambda x:'{'+','.join(map(str,x))+'}'
kind={'full-screen':1,'stacked-reels':2,'star-return':3,'dice-toss':4,'fortune-wheel':5,'triple-free':6,'third-reel':7,'queen-free':8,'splash-wild':9,'small-ways':10,'choice-free':11,'coin-lock':12,'joker-reels':13,'chilli-reels':14,'crown-deal':15,'hot-six':16,'cash-ringer':17,'streak':18}[d['evaluator']]
KNOB=sys.argv[sys.argv.index('--knob')+1] if '--knob' in sys.argv else {17:'crbell',1:'rtseven',2:None,3:'returnstar',4:'dicewild',5:'fwcrown',6:d.get('wild',{}).get('sym'),7:'rbseven'}.get(kind) or d['wild']['sym']
pay=list(d['paytable']); wild=d.get('wild',{}).get('sym'); sc=(d.get('trigger') or d.get('scatter') or d.get('coins') or {}).get('sym'); bell=d.get('coins',{}).get('bell'); syms=pay+[x for x in(wild,sc,bell) if x and x not in pay]
R,Y=d['board']['reels'],d['board']['rows']; core=open(H+'/../../../demo-app/js/v2/core.js').read(); LN=json.loads(re.sub(r',\s*\]',']',re.sub(r'//.*','',core[core.index('[',core.index('export const LINES')):core.index('];',core.index('export const LINES'))+1])))
T=tempfile.mkdtemp(); OPT=int(sys.argv[sys.argv.index('--option')+1]) if '--option' in sys.argv else -1   # -1: the choices take turns
def build(k):
    st=d.get('stack') or {'p':[0]*R}; w=lambda r,s:(k if s==KNOB and s in d['weights']['base'][r] else d['weights']['base'][r].get(s,0)); sp=(d.get('dice',{}).get('by') or d.get('scatter',{}).get('pays') or {}); fs=d.get('freeSpins',{}); wh=d.get('wheel') or [{'x':0,'w':1}]
    cv=d.get('coins',{}).get('values') or {'0':1}; ops=fs.get('options') or [{'mult':1,'by':{}}]*3
    h=f"""#define KIND {kind}
#define REELS {R}
#define ROWS {Y}
#define NS {len(syms)}
#define NPAY {len(pay)}
#define WILD {syms.index(wild) if wild else -1}
#define SCAT {syms.index(sc) if sc else -1}
#define NL {d['lines'] or 1}
#define STSYM {syms.index(st['sym']) if 'sym' in st else -1}
#define STONE {int(bool(st.get('one')))}
#define FULLX {d.get('fullMult',1)}
#define RMAX {d.get('respin',{}).get('max',0)}
#define DBL {d.get('dice',{}).get('double',1)}
#define NW {len(wh)}
#define EXPW {int(bool((d.get('wild') or {}).get('expand')))}
#define WM {d.get('wild',{}).get('mult',1)}
#define WDIV {d.get('waysDiv',1)}
#define FMAX {fs.get('max',0)}
#define FX {fs.get('mult',1)}
#define ANY0 {pay.index(d['anyOf']['syms'][0]) if 'anyOf' in d else 99}
#define ANYX {d.get('anyOf',{}).get('mult',0)}
#define COINS {d.get('coins',{}).get('trigger',0)}
#define CSPINS {d.get('coins',{}).get('spins',0)}
#define LAND {d.get('coins',{}).get('land',0)}
#define CMULT {d.get('coins',{}).get('reelMult',1)}
#define NCV {len(cv)}
#define OPT {OPT}
#define EXTRA {fs.get('extra',0)}
#define BELL {syms.index(bell) if bell else -1}
#define NX {len(d.get('streak') or [1])}
static const double SX[NX]={A(d.get('streak') or [1])};
static const double CV[NCV]={A(cv)},CVW[NCV]={A(cv.values())};
static const int OB[3][7]={A(A((o['by'].get(str(i),0) for i in range(7))) for o in ops)};static const double OM[3]={A(o['mult'] for o in ops)};
static const double W[REELS][NS]={A(A(w(r,s) for s in syms) for r in range(R))},SCP[7]={A(sp.get(str(i),0) for i in range(7))},STP[REELS]={A(st['p'])},STW[NPAY]={A((st.get('weights') or {}).get(s,0) for s in pay)},WX[NW]={A(x['x'] for x in wh)},WW[NW]={A(x['w'] for x in wh)};
static const int SPB[7]={A((fs.get('by') or {}).get(str(i),fs.get('spins',0) if i>2 else 0) for i in range(7))};
static const double XW[NPAY]={A((fs.get('expanding') or {}).get('weights',{}).get(s,0) for s in pay)};
static const int L[NL][REELS]={A(A(l) for l in (d.get('lineShapes') or LN)[:d['lines'] or 1])};
static const double PAY[NPAY][7]={A(A(d['paytable'][s].get(str(i),0) for i in range(7)) for s in pay)};
"""
    open(T+'/game.h','w').write(h); subprocess.check_call(['gcc','-O3','-march=native','-ffast-math','-w','-I',T,H+'/classic.c','-o',T+'/p','-lm'])
def run(k,n,seed):
    build(k); ps=[subprocess.Popen([T+'/p',str(n//2),str(seed*10+i)],stdout=subprocess.PIPE,text=True) for i in(0,1)]; o=[p.communicate()[0] for p in ps]; return sum(float(x.split()[1]) for x in o)/2,o[0]
k=next(x[KNOB] for x in d['weights']['base'] if KNOB in x); tgt=d['rtp']['target']
if '--write' in sys.argv:
    lo,hi=k*.2,k*3
    for i in range(14):
        k=(lo+hi)/2; r,_=run(k,N//12 if i<8 else N//3,7+i)
        if r>tgt: hi=k
        else: lo=k
    k=round(k,3)
r,o=run(k,N,99); print(gid,'option',OPT,KNOB,'weight',k,'RTP %.5f'%r,'\n ',o.strip())
if '--write' in sys.argv:
    for m in d['weights'].values():
        for x in m:
            if KNOB in x: x[KNOB]=k
    d['rtp']={'target':tgt,'scale':1,'measured':round(r,4),'simRounds':N,'note':'r36.94: calibrated with tools/engine5/csim/classic.c, a separate copy of the rules.'}
    open(F,'w').write(re.sub(r'\{\s+("[\w.-]+": [\d.]+,?\s*)+\}',lambda m:re.sub(r'\s*\n\s*',' ',m.group(0)),json.dumps(d,indent=1,ensure_ascii=False))+'\n')
