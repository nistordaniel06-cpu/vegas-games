#!/usr/bin/env python3
# Calibrates the games of the 27-slot collection that are not hold-and-spin: python3 calibrate-pack.py <id> [rounds] [--write]
import json,subprocess,sys,os,re,tempfile
H=os.path.dirname(os.path.abspath(__file__)); gid=sys.argv[1]; N=int(sys.argv[2]) if len(sys.argv)>2 and sys.argv[2].isdigit() else 50_000_000
P=f'{H}/../../../demo-app/js/engine5/math/{gid}.json'; d=json.load(open(P)); A=lambda x:'{'+','.join(map(str,x))+'}'
kind={'standard-line':1,'sticky-wild':2,'cluster-scatter':3,'rising-multiplier':4,'respin-wild':5,'walking-wild':6,'ways-cascade':7,'symbol-forge':8,'mystery-shield':9,'rewind':10,'giant-symbol':11,'wild-multiplier':12,'pawn-promotion':13,'twin-reels':14,'cluster-tide':15}[d['evaluator']]; pay=list(d['paytable']); sc=d['scatter']; st=sc['sym']; fs=d.get('freeSpins') or {'spins':0}
syms=pay+([d['wild']['sym']] if kind!=3 else [d['bomb']['sym']])+([fs['forge']['sym']] if kind==8 else [d['mystery']['sym']] if kind==9 else [fs['pawn']['sym']] if kind==13 else [])+([st] if not(kind!=3 and st==d['wild']['sym']) else [])
R=d['board']['reels']; w=lambda m,r:(d['weights'][m][r] if isinstance(d['weights'][m],list) else d['weights'][m]); top=max(map(int,sc['pays'])); kb=d['wild']['sym'] if kind==5 else st   # what is calibrated: the scatter, or the wild where it is the feature
core=open(H+'/../../../demo-app/js/v2/core.js').read(); LN=json.loads(re.sub(r',\s*\]',']',re.sub(r'//.*','',core[core.index('[',core.index('export const LINES')):core.index('];',core.index('export const LINES'))+1])))
hd=f"""#define KIND {kind}
#define REELS {R}
#define ROWS {d['board']['rows']}
#define NS {len(syms)}
#define NPAY {len(pay)}
#define SCAT {syms.index(st)}
#define KNOB {syms.index(kb)}
#define SCTOP {top}
#define KNOBFREE {1 if kind==1 else 0}
static const int SPB[{top+1}]={A((fs.get('by') or {}).get(str(i),fs['spins']) for i in range(top+1))};
static const double SCP[{top+1}]={A(sc['pays'].get(str(i),0) for i in range(top+1))};
static const double W[2][{R}][NS]={A(A(A(w(m,r).get(s,0) for s in syms) for r in range(R)) for m in('base','free' if 'free' in d['weights'] else 'base'))};
"""
if kind==4: hd+=f"#define MMAX {fs['rise']['max']}\n"
if kind in(8,9,13): hd+=f"#define EXTRA {len(pay)+1}\n"
if kind==8: o=fs['forge']['order']; hd+=f"#define TOP {pay.index(fs['forge']['to'])}\n#define NF {len(o)}\nstatic const int FR[NPAY]={A(o.index(s) if s in o else 99 for s in pay)};\n"
if kind in(9,11): x=d['mystery']['weights'] if kind==9 else fs['giant']['weights']; q=[x.get(s,0) for s in pay]+([x.get(d['wild']['sym'],0)] if kind==11 else []); hd+=f"#define NG {len(q)}\n#define GT {sum(q)}\nstatic const double GW[NG]={A(q)};\n"
if kind in(12,14): x=fs['wildMult' if kind==12 else 'twin']['weights']; hd+=f"#define NG {len(x)}\n#define GT {sum(x.values())}\nstatic const double GW[NG]={A(x.values())},GV[NG]={A(x)};\n"
if kind==14: x=fs['twin']['symbols']; assert list(fs['twin']['weights'])==['2','3','4','5']; hd+=f"#define TT {sum(x.values())}\nstatic const double TW[NPAY]={A(x.get(s,0) for s in pay)};\n"
if kind==15: hd+=f"#define MMAX {fs['tide']['max']}\n"
if kind==10: hd+=f"#define RMAX {fs['rewind']['max']}\n"
if kind==5: hd+=f"#define RMAX {d['respin']['max']}\n"
if kind==15: hd+=f"#define WILD {len(pay)}\nstatic const double PAY[NPAY][31]={A(A(d['paytable'][s][str(max(int(t) for t in d['paytable'][s] if int(t)<=n))] if n>=5 else 0 for n in range(31)) for s in pay)};\n"
elif kind==14: hd+=f"#define WILD {len(pay)}\n#define WDIV {d['waysDiv']}\nstatic const double PAY[NPAY][6]={A(A([0,0,0]+[d['paytable'][s][k] for k in '345']) for s in pay)};\n"
elif kind==7: hd+=f"#define WILD {len(pay)}\n#define WDIV {d['waysDiv']}\nstatic const double LAD[2][4]={A(A(d['ladder'][m]) for m in('base','free'))};\nstatic const double PAY[NPAY][6]={A(A([0,0,0]+[d['paytable'][s][k] for k in '345']) for s in pay)};\n"
elif kind!=3: hd+=f"#define WILD {len(pay)}\n#define NL {d['lines']}\nstatic const int L[NL][5]={A(A(l) for l in (d.get('lineShapes') or LN)[:d['lines']])};\nstatic const double PAY[NPAY][6]={A(A([0,0,0]+[d['paytable'][s][k] for k in '345']) for s in pay)};\n"
else:
    b=d['bomb']['values']; assert d['bomb'].get('base'); hd+=f"#define BOMB {len(pay)}\n#define NB {len(b)}\n#define BT {sum(b.values())}\nstatic const double BV[NB]={A(b)},BW[NB]={A(b.values())};\nstatic const double PAY[NPAY][3]={A(A(d['paytable'][s][k] for k in('8','10','12')) for s in pay)};\n"
if kind==1: x=fs['expanding']; assert x['pays']==d['paytable']; hd+=f"#define XT {sum(x['weights'].values())}\nstatic const double XW[NPAY]={A(x['weights'][s] for s in pay)};\n"
T=tempfile.mkdtemp(); open(T+'/game.h','w').write(hd); subprocess.check_call(['gcc','-O3','-march=native','-ffast-math','-I',T,H+'/pack.c','-o',T+'/p','-lm'])
def run(k,n,seed=1):
    ps=[subprocess.Popen([T+'/p',str(n//2),str(seed*10+i),repr(k)],stdout=subprocess.PIPE,text=True) for i in(0,1)]; o=[p.communicate()[0] for p in ps]; return sum(float(x.split()[1]) for x in o)/2,o[0]
k=w('base',1)[kb]; tgt=d['rtp']['target']
if '--write' in sys.argv:
    lo,hi=k*.3,k*2.2
    for i in range(15):
        k=(lo+hi)/2; r,_=run(k,N//10 if i<8 else N//2,7+i)
        if r>tgt: hi=k
        else: lo=k
    k=round(k,3)
r,o=run(k,N,99); print(gid,kb,'weight',k,'RTP %.5f'%r,'\n ',o.strip())
if '--write' in sys.argv:
    for m in(('base','free') if kind==1 else ('base',)):
        for x in(d['weights'][m] if isinstance(d['weights'][m],list) else [d['weights'][m]]):
            if kb in x: x[kb]=k
    d['rtp']={'target':tgt,'scale':1,'measured':round(r,4),'simRounds':N,'note':'r36.88+: calibrated with tools/engine5/csim (exact C copy of the rules).'}
    open(P,'w').write(re.sub(r'\{\s+("[\w.-]+": [\d.]+,?\s*)+\}',lambda m:re.sub(r'\s*\n\s*',' ',m.group(0)),json.dumps(d,indent=1,ensure_ascii=False))+'\n')
