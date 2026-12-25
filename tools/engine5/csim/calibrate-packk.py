#!/usr/bin/env python3
# r37.05 pack K: calibrate-packk.py <id> [rounds] [--write]. Turns the weight of the wild until the game pays 96%
import json,subprocess,sys,os,tempfile
H=os.path.dirname(os.path.abspath(__file__)); gid=sys.argv[1]; N=int(sys.argv[2]) if len(sys.argv)>2 and sys.argv[2].isdigit() else 20_000_000
F=f'{H}/../../../demo-app/js/engine5/math/{gid}.json'; d=json.load(open(F)); A=lambda x:'{'+','.join(map(str,x))+'}'; KIND={'giant-fruit':1,'dice-sum':2,'twin-crowns':3,'kings-row':4,'four-corners':5,'diamond-count':6,'pharaoh-gate':7,'best-symbols':8}[d['evaluator']]
Y=d['board']['rows']; pay=list(d['paytable']); w=(d.get('wild')or{}).get('sym'); sc=(d.get('scatter')or{}).get('sym'); syms=pay+[x for x in(w,sc) if x and x not in pay]; LN=d.get('lineShapes')
if not LN: LN=json.loads(subprocess.check_output(['node','--input-type=module','-e',f"import {{LINES}} from '{H}/../../../demo-app/js/v2/core.js';console.log(JSON.stringify(LINES.slice(0,{d['lines']})))"]))
T=tempfile.mkdtemp(); R=d['board']['reels']; fs=d.get('freeSpins',{}); BC=d.get('byCount',{})
if KIND>6: w0,w=w,sc   # the scatter is turned instead of the wild
else: w0=w
def put(D,k):
    for q in D['weights']['base']:
        if w in q: q[w]=k
def run(k,n,seed):
    D=json.loads(json.dumps(d)); put(D,k); B=d.get('blocks',{})
    open(T+'/game.h','w').write(f"""#define KIND {KIND}
#define Y {Y}
#define NS {len(syms)}
#define NPAY {len(pay)}
#define R {R}
#define SPINS {fs.get('spins',0)}
#define X1 {float(BC.get('1',1))}
#define X2 {float(BC.get('2',1))}
#define X3 {float(BC.get('3',1))}
#define WILD {syms.index(w0) if w0 else -1}
#define SCAT {syms.index(sc) if sc else -2}
#define NL {d['lines']}
#define BP {B.get('p',0)}
static const double W[R][NS]={A(A(r.get(q,0) for q in syms) for r in D['weights']['base'])},W2[R][NS]={A(A(r.get(q,0) for q in syms) for r in D['weights'].get('free',D['weights']['base']))},CO[NPAY][2]={A(A(d.get('corners',{}).get(q,{}).get(c,0) for c in '34') for q in pay)},BW[NS]={A(B.get('weights',{}).get(q,0) for q in syms)},SUMS[31]={A(d.get('sums',{}).get(str(i),0) for i in range(31))},SCP[6]={A((d.get('scatter')or{'pays':{}})['pays'].get(str(i),0) for i in range(6))},PAY[NPAY][6]={A(A(d['paytable'][q].get(str(c),0) for c in range(6)) for q in pay)};
static const int LN[NL][R]={A(A(l) for l in LN[:d['lines']])};
"""); subprocess.check_call(['gcc','-O3','-march=native','-ffast-math','-w','-I',T,H+'/packk.c','-o',T+'/p','-lm'])
    ps=[subprocess.Popen([T+'/p',str(n//2),str(seed*10+i)],stdout=subprocess.PIPE,text=True) for i in(0,1)]; o=[p.communicate()[0].split() for p in ps]; return sum(float(x[1]) for x in o)/2,' '.join(o[0])
k=next((q[w] for q in d['weights']['base'] if w in q),0)
if '--write' in sys.argv and w:
    lo,hi=k*.2,k*3
    for i in range(16):
        k=(lo+hi)/2; r,_=run(k,max(400000,N//(20 if i<8 else 5)),7)
        if r>.96: hi=k
        else: lo=k
    k=round(k,4)
r,o=run(k,N,99); print(gid,w,k,'RTP %.4f'%r,o,flush=True)
if '--write' in sys.argv:
    if w: put(d,k)
    d['rtp'].update(target=.96,scale=1,measured=round(r,4),simRounds=N,note='calibrated with tools/engine5/csim/packk.c, a separate copy of the rules.'); json.dump(d,open(F,'w'),indent=1,ensure_ascii=False)
