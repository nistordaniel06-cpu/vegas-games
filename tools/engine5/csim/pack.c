// Fast copies of three rule sets for calibration (see calibrate-pack.py): KIND 1 = lines with free spins and a special
// symbol (StandardLineEvaluator), 2 = lines with wilds that stay in the free spins (StickyWildEvaluator), 3 = pay anywhere
// with tumbles and multipliers (ClusterScatterEvaluator). Usage: ./p <rounds> <seed> <knob: scatter weight of the base game>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdint.h>
#include <math.h>
#include "game.h"
static uint64_t s[4]; static inline uint64_t rl(uint64_t x,int k){return x<<k|x>>(64-k);}
static inline double rnd(){uint64_t r=rl(s[1]*5,7)*9,t=s[1]<<17;s[2]^=s[0];s[3]^=s[1];s[1]^=s[2];s[0]^=s[3];s[2]^=t;s[3]=rl(s[3],45);return (r>>11)*(1.0/9007199254740992.0);}
static double cw[2][6][NS],rw[2][NS]; static int g[6][5];
static inline int pick(double*c){double x=rnd()*c[NS-1];int k=0;while(c[k]<=x)k++;return k;}
static void draw(int m){for(int r=0;r<REELS;r++)for(int y=0;y<ROWS;y++)g[r][y]=pick(cw[m][r]);}
static int count(int q){int n=0;for(int r=0;r<REELS;r++)for(int y=0;y<ROWS;y++)n+=g[r][y]==q;return n;}
static double scp(int n){if(n>SCTOP)n=SCTOP;return SCP[n];}
#if KIND!=3
static double lines(int k,int ex){double t=0;for(int l=0;l<NL;l++){int a=-1,n=0;for(;n<5;n++){int x=(k>>n&1)?WILD:g[n][L[l][n]];if(x==WILD)continue;if(a<0){if(x>=NPAY||x==ex){a=-2;break;}a=x;}else if(x!=a)break;}if(a>=0&&n>=3)t+=PAY[a][n];}return t/NL;}
#endif
#if KIND==3
static inline int pick2(){double x=rnd()*BT;int k=0;while(k<NB-1&&x>=BW[k])x-=BW[k++];return k;}
#endif
int main(int c,char**v){long N=atol(v[1]);uint64_t z=strtoull(v[2],0,10)*0x9E3779B97F4A7C15ull+1;double kn=atof(v[3]);
  for(int i=0;i<4;i++){z+=0x9E3779B97F4A7C15ull;uint64_t q=z;q=(q^q>>30)*0xBF58476D1CE4E5B9ull;q=(q^q>>27)*0x94D049BB133111EBull;s[i]=q^q>>31;}
  for(int m=0;m<2;m++)for(int r=0;r<REELS;r++){double t=0,u=0;for(int i=0;i<NS;i++){double w=(i==SCAT&&(m==0||KNOBFREE))?kn:W[m][r][i];t+=w;cw[m][r][i]=t;if(i!=SCAT)u+=w;if(!r)rw[m][i]=u;}}
  double S=0,S2=0,SB=0,mx=0;long nb=0,hit=0;
  for(long it=0;it<N;it++){double t=0,b=0;
#if KIND==3
    int fs=0;for(int sp=0;sp==0||fs>0;sp++){int m=sp>0;if(m)fs--;double bv[6][5];draw(m);for(int r=0;r<6;r++)for(int y=0;y<5;y++)bv[r][y]=g[r][y]==BOMB?BV[pick2()]:0;
      int sc=count(SCAT);double raw=0;for(;;){int n[NS]={0};for(int r=0;r<6;r++)for(int y=0;y<5;y++)n[g[r][y]]++;int any=0;for(int a=0;a<NPAY;a++)if(n[a]>=8){any=1;raw+=PAY[a][n[a]>=12?2:n[a]>=10?1:0];}if(!any)break;
        for(int r=0;r<6;r++){int k=4;for(int y=4;y>=0;y--)if(!(g[r][y]<NPAY&&n[g[r][y]]>=8)){g[r][k]=g[r][y];bv[r][k--]=bv[r][y];}for(;k>=0;k--){int q=pick(rw[m]);g[r][k]=q;bv[r][k]=q==BOMB?BV[pick2()]:0;}}}
      double bs=0;for(int r=0;r<6;r++)for(int y=0;y<5;y++)if(g[r][y]==BOMB)bs+=bv[r][y];double w=raw*(raw>0&&bs>0?bs:1)+scp(sc);
      if(!m){t=w;if(sc>=4){nb++;fs=SPINS;}}else{b+=w;if(sc>=3)fs+=5;}}
#else
    draw(0);int k=0;
#if KIND==2
    for(int r=1;r<4;r++)for(int y=0;y<ROWS;y++)if(g[r][y]==WILD)k|=1<<r;double p=lines(k,-1);for(int q=0;q<4&&k;q++){int nx=0;for(int r=1;r<4;r++)if(k>>r&1&&lines(k&~(1<<r),-1)<p-1e-9)nx|=1<<r;if(nx==k)break;k=nx;p=lines(k,-1);}t=p;
#else
    t=lines(0,-1);
#endif
    int sc=count(SCAT);t+=scp(sc);
    if(sc>=3){nb++;
#if KIND==2
      int h=0;for(int n=0;n<SPINS;n++){draw(1);for(int r=1;r<4;r++)for(int y=0;y<ROWS;y++)if(g[r][y]==WILD)h|=1<<r;b+=lines(h,-1);}
#else
      double x=rnd()*XT;int e=0;for(;x>=XW[e];e++)x-=XW[e];int left=SPINS,gd=0;while(left>0&&gd++<200){left--;draw(1);b+=lines(0,e);int q=count(SCAT);b+=scp(q);if(q>=3)left+=SPINS;int rr=0;for(int r=0;r<5;r++){int f=0;for(int y=0;y<ROWS;y++)f|=g[r][y]==e;rr+=f;}if(rr>=3)b+=PAY[e][rr];}
#endif
    }
#endif
    t+=b;S+=t;S2+=t*t;SB+=b;if(t>0)hit++;if(t>mx)mx=t;}
  double m=S/N;printf("rtp %.5f se %.5f bonus %.4f every %.1f avg %.1f hit %.4f max %.0f sd %.2f\n",m,sqrt((S2/N-m*m)/N),SB/N,(double)N/nb,SB/nb,(double)hit/N,mx,sqrt(S2/N-m*m));}
