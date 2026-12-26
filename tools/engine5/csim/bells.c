// Fast exact copy of the Golden Bells rules (StandardLineEvaluator 'ifHelps' + HoldAndSpinEvaluator) for calibration.
// Built and run by calibrate.py, which writes game.h from the math JSON. Usage: ./bells <rounds> <seed> <bell weight>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdint.h>
#include <math.h>
#include "game.h"
static uint64_t s[4]; static inline uint64_t rl(uint64_t x,int k){return x<<k|x>>(64-k);}
static inline double rnd(){uint64_t r=rl(s[1]*5,7)*9,t=s[1]<<17;s[2]^=s[0];s[3]^=s[1];s[1]^=s[2];s[0]^=s[3];s[2]^=t;s[3]=rl(s[3],45);return (r>>11)*(1.0/9007199254740992.0);}
static double cw[NR][NS],tw[NR],cp[2][NP],tp[2];
static int g[NR][NY];
static double lines(int k){ double t=0; int full[NR]; for(int r=0;r<NR;r++) full[r]=r>0&&r<NR-1&&(k>>(r-1)&1);
  for(int l=0;l<NL;l++){ int a=g[0][L[l][0]]; if(a>=NPAY) continue; int n=1; for(;n<NR;n++){ int x=full[n]?WILD:g[n][L[l][n]]; if(x!=a&&x!=WILD) break; } if(n>=3) t+=PAY[a][n]; } return t/NL; }
int main(int c,char**v){ long N=atol(v[1]); uint64_t z=strtoull(v[2],0,10)*0x9E3779B97F4A7C15ull+1; double bw=atof(v[3]);
  for(int i=0;i<4;i++){z+=0x9E3779B97F4A7C15ull;uint64_t q=z;q=(q^q>>30)*0xBF58476D1CE4E5B9ull;q=(q^q>>27)*0x94D049BB133111EBull;s[i]=q^q>>31;}
  for(int r=0;r<NR;r++){double t=0;for(int i=0;i<NS;i++){t+=i==BELL?bw:W[r][i];cw[r][i]=t;}tw[r]=t;}
  for(int m=0;m<2;m++){double t=0;for(int i=0;i<NP;i++){t+=(m==0&&PONLY[i])?0:PW[i];cp[m][i]=t;}tp[m]=t;}
  double S=0,S2=0,SL=0,SB=0,SC=0,mx=0; long nb=0,hit=0,full=0,ncol=0,grand=0,major=0,exp=0,sn=0,near=0;
  for(long i=0;i<N;i++){ int nB=0,star=0,dol=0,cr=0; int bc[NR*NY];
    for(int r=0;r<NR;r++)for(int y=0;y<NY;y++){double x=rnd()*tw[r];int k=0;while(cw[r][k]<=x)k++;g[r][y]=k;if(k==BELL)bc[nB++]=r*NY+y;else if(k==STAR)star++;else if(k==DOLLAR)dol++;else if(k==WILD)cr|=1<<(r-1);}
    int keep=cr; double p=lines(keep); if(keep){for(int it=0;it<4;it++){int nx=0;for(int b=0;b<NR-2;b++)if(keep>>b&1&&lines(keep&~(1<<b))<p-1e-9)nx|=1<<b; if(nx==keep)break; keep=nx;p=lines(keep);} if(keep)exp++;}
    double sc=(star>=3?STARP:0)+(dol>=3?DOLP[dol>5?5:dol]:0),b=0;
    if(nB==4)near++;
    if(nB>=TRIG){ nb++; int lk[NR*NY]={0},n=nB,gr=0,mult=0,mj=0; double cash=0,col=0,jp=0;
      #define DRAW(m) ({double x=rnd()*tp[m];int k=0;while(cp[m][k]<=x)k++;k;})
      #define ADD(k) do{ if(PK[k]==0)cash+=PV[k];else if(PK[k]==1){jp+=PV[k];if(PL[k]==2)gr++;if(PL[k]==1)mj++;}else if(PK[k]==2)mult+=PV[k]-1; }while(0)
      for(int j=0;j<nB;j++){lk[bc[j]]=1;int k=DRAW(0);ADD(k);}
      int left=RESP; while(left>0&&n<NR*NY){left--;int f=0,nc=0,ne=0;for(int q=0;q<NR*NY;q++)if(!lk[q]&&rnd()<LAND){lk[q]=1;n++;f=1;int k=DRAW(1);if(PK[k]==3)nc++;else if(PK[k]==4)ne++;else ADD(k);} if(nc){double x=cash<CAPC?cash:CAPC;col+=nc*x;ncol+=nc;} if(f)left=RESP+ne;}
      int mm=1+mult; if(mm>MAXM)mm=MAXM; b=(cash+col)*mm*(n==NR*NY?FULLM:1)+jp; if(n==NR*NY)full++; if(gr>=NEEDG)grand++; major+=mj; }
    double t=p+sc+b; S+=t;S2+=t*t;SL+=p;SC+=sc;SB+=b;if(t>0)hit++;if(t>mx)mx=t; if(p>0)sn++; }
  double m=S/N; printf("rtp %.5f se %.5f lines %.4f scat %.4f bonus %.4f every %.1f avg %.1f hit %.4f max %.0f full1in %.0f collect/bonus %.3f grand1in %.0f major1in %.0f expand %.4f four %.4f sd %.2f\n",m,sqrt((S2/N-m*m)/N),SL/N,SC/N,SB/N,(double)N/nb,SB/nb,(double)hit/N,mx,full?(double)nb/full:0,(double)ncol/nb,grand?(double)N/grand:0,major?(double)N/major:0,(double)exp/N,(double)near/N,sqrt(S2/N-m*m)); }
