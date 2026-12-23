#!/usr/bin/env python3
# Vegas Bonanza and Vegas Olimp Gates: every way to play (bets and buys) on its own target. calibrate-anywhere.py <id> <way> [rounds] [--write]
# <way>: b0..b3 (bets; knob = weight of the scatter), y0..y2 (buys; knob = weight of the orb in that set of reels)
import json,subprocess,sys,os,tempfile,re
H=os.path.dirname(os.path.abspath(__file__)); gid,way=sys.argv[1:3]; N=int(sys.argv[3]) if len(sys.argv)>3 and sys.argv[3].isdigit() else 20_000_000
F=f'{H}/../../../demo-app/js/engine5/math/{gid}.json'; d=json.load(open(F)); A=lambda x:'{'+','.join(map(str,x))+'}'; fs=d['freeSpins']
buy=way[0]=='y'; w=d['buys' if buy else 'bets'][int(way[1])]; base='base' if buy else w['set']; free=w['set'] if buy else fs.get('set','free'); K=d['bomb']['sym'] if buy else d['scatter']['sym']; KS=free if buy else base
pay=list(d['paytable']); syms=pay+[d['scatter']['sym'],d['bomb']['sym']]; V=d['bomb']['values']; vals=sorted({int(k) for x in V.values() for k in x}); T=tempfile.mkdtemp()
def run(k,n,seed):
    W=[dict(d['weights'][base]),dict(d['weights'][free])]; W[1 if buy else 0][K]=k; O=[V.get(q,V['all']) for q in(base,free)]
    h=f"""#define NS {len(syms)}
#define NPAY {len(pay)}
#define SCAT {len(pay)}
#define ORB {len(pay)+1}
#define NO {len(vals)}
#define SPINS {fs['spins']}
#define FMAX {fs.get('max',999)}
#define PERSIST {int(bool(fs.get('persist')))}
#define BUY {w['spins'] if buy else 0}
#define COST {float(w['cost'])}
#define CAP {float(d['maxWin'])}
static const double W[2][NS]={A(A(x.get(q,0) for q in syms) for x in W)},SCP[7]={A(d['scatter']['pays'].get(str(i),0) for i in range(7))},OW[2][NO]={A(A(x.get(str(v),0) for v in vals) for x in O)},PAY[NPAY][3]={A(A(d['paytable'][q][c] for c in('8','10','12')) for q in pay)};
static const int OV[NO]={A(vals)};
"""
    open(T+'/game.h','w').write(h); subprocess.check_call(['gcc','-O3','-march=native','-ffast-math','-w','-I',T,H+'/anywhere.c','-o',T+'/p','-lm'])
    ps=[subprocess.Popen([T+'/p',str(n//2),str(seed*10+i)],stdout=subprocess.PIPE,text=True) for i in(0,1)]; o=[p.communicate()[0].split() for p in ps]
    # the bonus is rare and wild: while searching, its measured average (the buy with the same spins, already calibrated) stands in for it
    B=d['rtp'].get('ways',{}).get('free-buy'); q=lambda x:float(x[1])-float(x[5])+B*d['buys'][0]['cost']/float(x[7])/w['cost']
    return sum(float(x[1]) for x in o)/2,' '.join(o[0]),None if buy or not B else sum(q(x) for x in o)/2
k=d['weights'][KS].get(K,1); tgt=.96
if '--write' in sys.argv:
    lo,hi=k*.75,k*1.35
    for i in range(14):
        k=(lo+hi)/2; r,_,e=run(k,min(N,3_000_000 if i<6 else 12_000_000),7); r=e or r
        if r>tgt: hi=k
        else: lo=k
    k=round(k,4)
r,o,e=run(k,N,99); print(gid,way,w['id'],KS,K,k,'RTP %.4f'%r,'smooth %.4f'%(e or r),'\n ',o.strip(),flush=True)
if '--write' in sys.argv:
    d=json.load(open(F)); d['weights'][KS][K]=k; d['rtp'].setdefault('ways',{})[w['id']+('-buy' if buy else '')]=round(r,4)
    if way=='b0': d['rtp'].update(target=tgt,scale=1,measured=round(r,4),simRounds=N,note='r36.98: calibrated with tools/engine5/csim/anywhere.c, a separate copy of the rules.')
    json.dump(d,open(F,'w'),indent=1,ensure_ascii=False)
