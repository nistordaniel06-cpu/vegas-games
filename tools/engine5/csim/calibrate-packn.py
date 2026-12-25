#!/usr/bin/env python3
# r37.07 pack N: calibrate-packn.py <id> [rounds] [--write] [--buy] [--price]. Turns the weight of the symbol that starts the bonus until the game pays 96%;
# --price sets the price of BUY to the average bought round divided by 0.96
import json,subprocess,sys,os,tempfile
H=os.path.dirname(os.path.abspath(__file__)); gid=sys.argv[1]; N=int(sys.argv[2]) if len(sys.argv)>2 and sys.argv[2].isdigit() else 4_000_000; BUY='--buy' in sys.argv or '--price' in sys.argv
F=f'{H}/../../../demo-app/js/engine5/math/{gid}.json'; d=json.load(open(F)); A=lambda x:'{'+','.join(map(str,x))+'}'; KIND={'rolling-ways':1,'gold-train':2,'night-howl':3,'mask-thief':4,'tower-climb':5,'lock':7 if (d.get('lock')or{}).get('magnet') else 6,'treasure-dig':8}[d['evaluator']]
R,Y=d['board']['reels'],d['board']['rows']; Y-=1 if KIND==2 else 0; pay=list(d['paytable']); w=d['wild']['sym']; sc=(d.get('scatter') or d['trigger'])['sym']; ky=(d.get('tower')or{}).get('sym'); syms=pay+[x for x in(w,sc,ky) if x]; T=tempfile.mkdtemp()
sets=lambda x:x if isinstance(x,list) else [x]*R; G=lambda k,q,z=0:(d.get(k)or{}).get(q,z); V=(d.get('lock')or d.get('dig')or{'values':{'1':1}})['values']
LN=d.get('lineShapes')
if not LN and d['lines']: LN=json.loads(subprocess.check_output(['node','--input-type=module','-e',f"import {{LINES}} from '{H}/../../../demo-app/js/v2/core.js';console.log(JSON.stringify(LINES.slice(0,{d['lines']})))"]))
def put(D,k):
    for q in sets(D['weights']['base']):
        if sc in q: q[sc]=k
def run(k,n,seed):
    D=json.loads(json.dumps(d)); put(D,k)
    open(T+'/game.h','w').write(f"""#define KIND {KIND}
#define R {R}
#define Y {Y}
#define NS {len(syms)}
#define NPAY {len(pay)}
#define WILD {syms.index(w)}
#define SCAT {syms.index(sc)}
#define KEY {syms.index(ky) if ky else -1}
#define NL {d['lines'] or 1}
#define DIV {float(d.get('waysDiv',1))}
#define SPINS {G('freeSpins','spins')}
#define STEPS {G('cascade','maxSteps')}
#define CAP {float(d['maxWin'])}
#define BUY {int(BUY)}
#define TP {G('train','p') or G('howl','p')}
#define TRIG {G('trigger','count',9)}
#define LP {G('lock','p') or G('dig','p')}
#define MAG {G('lock','magnet')}
#define TOP {G('lock','rows') or Y}
#define PLACES {G('dig','places')}
#define NV {len(V)}
static const double W[2][R][NS]={A(A(A(r.get(q,0) for q in syms) for r in sets(D['weights'].get(m,D['weights']['base']))) for m in('base','free'))},SCP[7]={A((d.get('scatter')or{'pays':{}})['pays'].get(str(i),0) for i in range(7))},PAY[NPAY][7]={A(A(d['paytable'][q].get(str(c),0) for c in range(7)) for q in pay)},
 HT[2][5]={A(A((d.get('heights')or{}).get(m,{}).get(str(i),0) for i in range(2,7)) for m in('base','free'))},CARGO[NS]={A(G('train','cargo',{}).get(q,0) for q in syms)},FL[5]={A((G('tower','floors',[1]*5)))},VAL[NV]={A(V)},VW[NV]={A(V.values())},BY[6]={A(G('dig','by',{}).get(str(i),0) for i in range(6))};
static const int LN[NL][R]={A(A(l) for l in LN) if LN else '{{0}}'};
"""); subprocess.check_call(['gcc','-O3','-march=native','-ffast-math','-w','-I',T,H+'/packn.c','-o',T+'/p','-lm'])
    ps=[subprocess.Popen([T+'/p',str(n//2),str(seed*10+i)],stdout=subprocess.PIPE,text=True) for i in(0,1)]; o=[p.communicate()[0].split() for p in ps]; return sum(float(x[1]) for x in o)/2,' '.join(o[0])
k=next(q[sc] for q in sets(d['weights']['base']) if sc in q)
if '--write' in sys.argv:
    lo,hi=k*.4,k*2
    for i in range(14):
        k=(lo+hi)/2; r,_=run(k,max(200000,N//(12 if i<7 else 4)),7)
        if r>.96: hi=k
        else: lo=k
    k=round(k,4)
r,o=run(k,N,99)
if '--price' in sys.argv: d['buys'][0]['cost']=round(r/.96); json.dump(d,open(F,'w'),indent=1,ensure_ascii=False)
print(gid,'buy %d'%d['buys'][0]['cost'] if BUY else '',sc,k,'RTP %.4f'%(r/(d['buys'][0]['cost'] if BUY else 1)),o,flush=True)
if '--write' in sys.argv:
    put(d,k); d['rtp'].update(target=.96,scale=1,measured=round(r,4),simRounds=N,note='calibrated with tools/engine5/csim/packn.c, a separate copy of the rules.'); json.dump(d,open(F,'w'),indent=1,ensure_ascii=False)
