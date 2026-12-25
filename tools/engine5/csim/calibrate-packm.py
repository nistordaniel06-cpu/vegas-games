#!/usr/bin/env python3
# r37.06 pack M: calibrate-packm.py <id> [rounds] [--write] [--buy]. Turns one weight (the wild, or the scatter of the falling games) until the game pays 96%
import json,subprocess,sys,os,tempfile
H=os.path.dirname(os.path.abspath(__file__)); gid=sys.argv[1]; N=int(sys.argv[2]) if len(sys.argv)>2 and sys.argv[2].isdigit() else 4_000_000; BUY='--buy' in sys.argv
F=f'{H}/../../../demo-app/js/engine5/math/{gid}.json'; d=json.load(open(F)); A=lambda x:'{'+','.join(map(str,x))+'}'; KIND={'twin-tables':1,'ring-turn':2,'sugar-trail':3,'honey-hive':4}[d['evaluator']]
R,Y=d['board']['reels'],d['board']['rows']; pay=list(d['paytable']); w=d['wild']['sym']; sc=(d.get('scatter')or{}).get('sym'); wk=(d.get('walker')or{}).get('sym'); syms=pay+[x for x in(w,sc,wk) if x and x not in pay]; K=sc if KIND>2 else w; fs=d.get('freeSpins',{}); T=tempfile.mkdtemp()
sets=lambda x:x if isinstance(x,list) else [x]*R
def put(D,k):
    for q in sets(D['weights']['base']):
        if K in q: q[K]=k
def run(k,n,seed):
    D=json.loads(json.dumps(d)); put(D,k); tiers=sorted({int(t) for p in d['paytable'].values() for t in p}); cols=[str(t) for t in tiers] if KIND>2 else [str(i) for i in range(6)]
    open(T+'/game.h','w').write(f"""#define KIND {KIND}
#define R {R}
#define Y {Y}
#define NS {len(syms)}
#define NPAY {len(pay)}
#define WILD {syms.index(w)}
#define SCAT {syms.index(sc) if sc else -2}
#define WALK {syms.index(wk) if wk else -3}
#define WB {(d.get('walker')or{}).get('base',0)}
#define WF {(d.get('walker')or{}).get('free',0)}
#define HMAX {(d.get('honey')or{}).get('max',1)}
#define NL {d['lines'] or 1}
#define TURNS {(d.get('ring')or{}).get('max',0)}
#define SPINS {fs.get('spins',0)}
#define STEPS {d.get('cascade',{}).get('maxSteps',0)}
#define CAP {float(d.get('maxWin',1e9))}
#define BUY {int(BUY)}
static const double W[2][R][NS]={A(A(A(r.get(q,0) for q in syms) for r in sets(D['weights'].get(m,D['weights']['base']))) for m in('base','free'))},SCP[7]={A((d.get('scatter')or{'pays':{}})['pays'].get(str(i),0) for i in range(7))},PAY[NPAY][6]={A(A(d['paytable'][q].get(c,0) for c in cols) for q in pay)};
static const int LN[NL][R]={A(A(l) for l in d['lineShapes']) if d.get('lineShapes') else '{{0}}'},LEN[R]={A(d.get('columns') or [Y]*R)},TIER[6]={A(cols)};
"""); subprocess.check_call(['gcc','-O3','-march=native','-ffast-math','-w','-I',T,H+'/packm.c','-o',T+'/p','-lm'])
    ps=[subprocess.Popen([T+'/p',str(n//2),str(seed*10+i)],stdout=subprocess.PIPE,text=True) for i in(0,1)]; o=[p.communicate()[0].split() for p in ps]; return sum(float(x[1]) for x in o)/2,' '.join(o[0])
k=next(q[K] for q in sets(d['weights']['base']) if K in q)
if '--write' in sys.argv:
    lo,hi=k*.3,k*2.5
    for i in range(14):
        k=(lo+hi)/2; r,_=run(k,max(200000,N//(12 if i<7 else 4)),7)
        if r>.96: hi=k
        else: lo=k
    k=round(k,4)
r,o=run(k,N,99); print(gid,'buy' if BUY else '',K,k,'RTP %.4f'%(r/(d['buys'][0]['cost'] if BUY else 1)),o,flush=True)
if '--write' in sys.argv:
    put(d,k); d['rtp'].update(target=.96,scale=1,measured=round(r,4),simRounds=N,note='calibrated with tools/engine5/csim/packm.c, a separate copy of the rules.'); json.dump(d,open(F,'w'),indent=1,ensure_ascii=False)
