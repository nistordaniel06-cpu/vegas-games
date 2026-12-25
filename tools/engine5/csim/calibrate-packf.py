#!/usr/bin/env python3
# r37.02 pack F: calibrate-packf.py <id> [rounds] [--write] [--buy] [--k <set:sym>]
import json,subprocess,sys,os,tempfile
H=os.path.dirname(os.path.abspath(__file__)); gid=sys.argv[1]; N=int(sys.argv[2]) if len(sys.argv)>2 and sys.argv[2].isdigit() else 20_000_000; BUY='--buy' in sys.argv
F=f'{H}/../../../demo-app/js/engine5/math/{gid}.json'; d=json.load(open(F)); A=lambda x:'{'+','.join(map(str,x))+'}'; KIND={'two-way':1,'lucky-hold':2,'sticky-mult':3,'gem-quake':4}[d['evaluator']]
R,Y=d['board']['reels'],d['board']['rows']; pay=list(d['paytable']); w=(d.get('wild')or{}).get('sym'); sc=d['scatter']['sym']; syms=pay+[x for x in(w,sc) if x]; fs=d.get('freeSpins')or{}
second={1:'free',2:'respin',3:'free',4:'free'}[KIND]; K=sys.argv[sys.argv.index('--k')+1].split(':') if '--k' in sys.argv else {1:('base',w),2:('both',w),3:('free',w),4:('base',sc)}[KIND]
LN=d.get('lineShapes')
if not LN and KIND<4: LN=json.loads(subprocess.check_output(['node','--input-type=module','-e',f"import {{LINES}} from '{H}/../../../demo-app/js/v2/core.js';console.log(JSON.stringify(LINES.slice(0,{d['lines']})))"]))
T=tempfile.mkdtemp(); sets=lambda x:x if isinstance(x,list) else [x]*R
def put(D,k):
    for s in (('base',second) if K[0]=='both' else (K[0],)):
        for q in (D['weights'][s] if isinstance(D['weights'][s],list) else [D['weights'][s]]):
            if K[1] in q: q[K[1]]=k
def run(k,n,seed):
    D=json.loads(json.dumps(d)); put(D,k); W=[sets(D['weights']['base']),sets(D['weights'][second])]
    cols=['5','7','9','11','13','15'] if KIND==4 else [str(i) for i in range(6)]
    h=f"""#define KIND {KIND}
#define R {R}
#define Y {Y}
#define NS {len(syms)}
#define NPAY {len(pay)}
#define WILD {syms.index(w) if w else -1}
#define SCAT {syms.index(sc)}
#define NL {d['lines'] or 1}
#define SPINS {fs.get('spins',0)}
#define FMAX {fs.get('max',999)}
#define CAP {float(d.get('maxWin',1e9))}
#define BUY {int(BUY)}
#define STEPS {d.get('cascade',{}).get('maxSteps',0)}
#define SPMAX {float(d.get('spot',{}).get('max',0))}
#define M2 {(d.get('wild')or{}).get('mults',{}).get('2',0)}
#define M3 {(d.get('wild')or{}).get('mults',{}).get('3',0)}
static const double W[2][R][NS]={A(A(A(r.get(q,0) for q in syms) for r in x) for x in W)},SCP[8]={A(d['scatter']['pays'].get(str(i),0) for i in range(8))},PAY[NPAY][6]={A(A(d['paytable'][q].get(c,0) for c in cols) for q in pay)};
static const int LN[NL][5]={A(A(l) for l in LN) if LN else '{{0}}'};
"""
    open(T+'/game.h','w').write(h); subprocess.check_call(['gcc','-O3','-march=native','-ffast-math','-w','-I',T,H+'/packf.c','-o',T+'/p','-lm'])
    ps=[subprocess.Popen([T+'/p',str(n//2),str(seed*10+i)],stdout=subprocess.PIPE,text=True) for i in(0,1)]; o=[p.communicate()[0].split() for p in ps]; return sum(float(x[1]) for x in o)/2,' '.join(o[0])
g=d['weights'][second if K[0]=='both' else K[0]]; k=next(q[K[1]] for q in (g if isinstance(g,list) else [g]) if K[1] in q); tgt=.96
if '--write' in sys.argv:
    lo,hi=k*.3,k*2.5
    for i in range(16):
        k=(lo+hi)/2; r,_=run(k,max(400000,N//(20 if i<8 else 5)),7)
        if r>tgt: hi=k
        else: lo=k
    k=round(k,4)
r,o=run(k,N,99); print(gid,'buy' if BUY else '',K,k,'RTP %.4f'%r,o,flush=True)
if '--write' in sys.argv:
    put(d,k); d['rtp'].update(target=tgt,scale=1,measured=round(r,4),simRounds=N,note='r37.02: calibrated with tools/engine5/csim/packf.c, a separate copy of the rules.'); json.dump(d,open(F,'w'),indent=1,ensure_ascii=False)
