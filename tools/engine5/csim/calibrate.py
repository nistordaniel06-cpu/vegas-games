#!/usr/bin/env python3
# Calibrates the Golden Bells family on hundreds of millions of rounds (the JS calibrator needs hours for that).
# Usage: python3 tools/engine5/csim/calibrate.py <id> [rounds] [--write]   ·   then: node tools/engine5/pack.mjs
import json,subprocess,sys,os,re,tempfile
H=os.path.dirname(os.path.abspath(__file__)); gid=sys.argv[1]; N=int(sys.argv[2]) if len(sys.argv)>2 and sys.argv[2].isdigit() else 100_000_000
P=f'{H}/../../../demo-app/js/engine5/math/{gid}.json'; d=json.load(open(P)); h=d['hold']; tok=h['sym']
pay=list(d['paytable']); wl=d['wild']['sym']; sl=[x['sym'] for x in d['scatters']]; syms=pay+[wl]+sl+[tok]; W=[[w.get(s,0) for s in syms] for w in d['weights']['base']]; assert all(set(w)<=set(syms) for w in d['weights']['base'])
sc={x['sym']:x['pays'] for x in d['scatters']}; pk={'cash':0,'jackpot':1,'mult':2,'collect':3,'extra':4}; lv={'major':1,'grand':2}; A=lambda x:'{'+','.join(map(str,x))+'}'
PR=h['prizes']; NR=d['board']['reels']; NY=d['board']['rows']; assert d['wild']['expand']=={'reels':list(range(1,NR-1)),'mode':'ifHelps'} and h['need']=={'grand':h['need']['grand']}
hd=f"""#define NR {NR}
#define NY {NY}
#define NS {len(syms)}
#define NPAY {len(pay)}
#define WILD {len(pay)}
#define STAR {len(pay)+1 if len(sl)>1 else -1}
#define DOLLAR {len(pay)+len(sl)}
#define BELL {len(pay)+len(sl)+1}
#define NL {d['lines']}
#define NP {len(PR)}
#define TRIG {h['trigger']}
#define RESP {h['respins']}
#define LAND {h['land']}
#define MAXM {h['maxMult']}
#define FULLM {h['fullMult']}
#define CAPC {h.get('collectCap',1e9)}
#define NEEDG {h['need']['grand']}
#define STARP {sc[sl[0]]['3'] if len(sl)>1 else 0}
static const double DOLP[6]={A([0,0,0]+[sc[sl[-1]][k] for k in '345'])};
static const double PAY[NPAY][NR+1]={A(A([0,0,0]+[d['paytable'][s][str(k)] for k in range(3,NR+1)]) for s in pay)};
static const double W[NR][NS]={A(A(w) for w in W)};
static const int L[NL][NR]={A(A(l) for l in d['lineShapes'][:d['lines']])};
static const double PV[NP]={A(p['value'] for p in PR)},PW[NP]={A(p['w'] for p in PR)};
static const int PK[NP]={A(pk[p['kind']] for p in PR)},PL[NP]={A(lv.get(p.get('level'),0) for p in PR)},PONLY[NP]={A(int(p.get('only')=='respin') for p in PR)};
"""
T=tempfile.mkdtemp(); open(T+'/game.h','w').write(hd); subprocess.check_call(['gcc','-O3','-march=native','-ffast-math','-I',T,H+'/bells.c','-o',T+'/b','-lm'])
def run(w,n,seed=1):
    ps=[subprocess.Popen([T+'/b',str(n//2),str(seed*10+i),repr(w)],stdout=subprocess.PIPE,text=True) for i in (0,1)]; o=[p.communicate()[0] for p in ps]; r=[float(x.split()[1]) for x in o]; return sum(r)/2,o[0]
w=d['weights']['base'][0][tok]; tgt=d['rtp']['target']
if '--write' in sys.argv:
    lo,hi=w*.5,w*1.6
    for i in range(16):
        w=(lo+hi)/2; r,_=run(w,20_000_000 if i<9 else N,7+i)
        if r>tgt: hi=w
        else: lo=w
        if i>9 and abs(r-tgt)<.0004: break
    w=round(w,2)
r,o=run(w,N,99); print(gid,'weight',w,'RTP %.5f'%r,'\n ',o.strip())
if '--write' in sys.argv:
    for x in d['weights']['base']: x[tok]=w
    d['rtp']={'target':tgt,'scale':1,'measured':round(r,4),'simRounds':N,'note':'r36.88: Bell weight calibrated with tools/engine5/csim (exact C copy of the rules). MAJOR and GRAND pay from the jackpot meters on top of this return.'}
    s=re.sub(r'\{\s+("[\w.-]+": [\d.]+,?\s*)+\}',lambda m:re.sub(r'\s*\n\s*',' ',m.group(0)),json.dumps(d,indent=1,ensure_ascii=False)); open(P,'w').write(s+'\n')
