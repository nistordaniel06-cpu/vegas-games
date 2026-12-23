// Fast, separately written copy of evaluators/anywhere.js for calibration (see calibrate-anywhere.py). ./p <rounds> <seed>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdint.h>
#include <math.h>
#include "game.h"
static uint64_t s[4]; static inline uint64_t rl(uint64_t x,int k){return x<<k|x>>(64-k);}
static inline double rnd(){uint64_t r=rl(s[1]*5,7)*9,t=s[1]<<17;s[2]^=s[0];s[3]^=s[1];s[1]^=s[2];s[0]^=s[3];s[2]^=t;s[3]=rl(s[3],45);return (r>>11)*(1.0/9007199254740992.0);}
static uint8_t T[2][2][4096];  // [base|free][first|refill]
static double cw[2][2][NS];
static inline int pk(int m,int f){double x=rnd()*cw[m][f][NS-1];int k=0;while(cw[m][f][k]<=x)k++;return k;}
static double ow[2]; static inline int orb(int m){double x=rnd()*ow[m];int k=0;while(k<NO-1&&x>=OW[m][k])x-=OW[m][k++];return OV[k];}
static int run; static int sc;
static double spin(int m,int persist){int g[30],v[30],n[NS];double raw=0;for(int i=0;i<30;i++){g[i]=pk(m,0);v[i]=g[i]==ORB?orb(m):0;}
  sc=0;for(int i=0;i<30;i++)sc+=g[i]==SCAT;double sp=sc>=4?SCP[sc>6?6:sc]:0;
  for(int t=0;t<60;t++){memset(n,0,sizeof n);for(int i=0;i<30;i++)n[g[i]]++;int any=0;for(int a=0;a<NPAY;a++)if(n[a]>=8){any=1;raw+=PAY[a][n[a]>=12?2:n[a]>=10?1:0];}if(!any)break;
    for(int r=0;r<6;r++){int k=4;for(int y=4;y>=0;y--){int q=r*5+y;if(g[q]<NPAY&&n[g[q]]>=8)continue;g[r*5+k]=g[q];v[r*5+k]=v[q];k--;}for(;k>=0;k--){int q=pk(m,1);g[r*5+k]=q;v[r*5+k]=q==ORB?orb(m):0;}}}
  int o=0;for(int i=0;i<30;i++)if(g[i]==ORB)o+=v[i];double x=1;if(raw>0&&o>0){if(persist){run+=o;x=run;}else x=o;}return raw*x+sp;}
int main(int c,char**av){long N=atol(av[1]);uint64_t z=strtoull(av[2],0,10)*0x9E3779B97F4A7C15ull+1;for(int i=0;i<4;i++){z+=0x9E3779B97F4A7C15ull;uint64_t q=z;q=(q^q>>30)*0xBF58476D1CE4E5B9ull;q=(q^q>>27)*0x94D049BB133111EBull;s[i]=q^q>>31;}
  for(int m=0;m<2;m++){double t=0,u=0;for(int i=0;i<NS;i++){cw[m][0][i]=t+=W[m][i];cw[m][1][i]=u+=i==SCAT?0:W[m][i];}ow[m]=0;for(int i=0;i<NO;i++)ow[m]+=OW[m][i];}
  double S=0,S2=0,SB=0,mx=0;long nb=0,hit=0,cap=0;
  for(long it=0;it<N;it++){double t=0,b=0;int left=0;if(BUY)left=BUY;else{t=spin(0,0);if(sc>=4)left=SPINS;}if(left){nb++;run=0;int aw=left;while(left>0&&t+b<CAP){left--;b+=spin(1,PERSIST);if(sc>=3&&aw+5<=FMAX){left+=5;aw+=5;}}}
    t+=b;if(t>=CAP){t=CAP;cap++;}S+=t;S2+=t*t;SB+=b;if(t>0)hit++;if(t>mx)mx=t;}
  double m=S/N;printf("rtp %.6f se %.6f bonus %.4f every %.1f avg %.1f hit %.4f max %.0f capped %ld sd %.1f\n",m/COST,sqrt((S2/N-m*m)/N)/COST,SB/N/COST,(double)N/(nb?nb:1),SB/(nb?nb:1),(double)hit/N,mx,cap,sqrt(S2/N-m*m));}
