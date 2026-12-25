// r37.05 pack K, a separately written copy of evaluators/packk.js for calibration (see calibrate-packk.py). ./p <rounds> <seed>
// KIND 1 giant fruit, 2 dice sum, 3 twin crowns, 4 king's row; pack L (evaluators/packl.js): 5 four corners, 6 blue diamonds, 7 pharaoh gate, 8 amazon drum
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdint.h>
#include <math.h>
#include "game.h"
static uint64_t s[4]; static inline uint64_t rl(uint64_t x,int k){return x<<k|x>>(64-k);}
static inline double rnd(){uint64_t r=rl(s[1]*5,7)*9,t=s[1]<<17;s[2]^=s[0];s[3]^=s[1];s[1]^=s[2];s[0]^=s[3];s[2]^=t;s[3]=rl(s[3],45);return (r>>11)*(1.0/9007199254740992.0);}
static int pick(const double*w,int n){double t=0;for(int i=0;i<n;i++)t+=w[i];double x=rnd()*t;for(int i=0;i<n;i++){x-=w[i];if(x<0)return i;}return n-1;}
static int g[R][Y];
// the best prize of one line: the symbol after the leading wilds, or the wilds themselves when they have their own prize
static double line(int(*a)[Y],const int*L,int*len){int w=0;while(w<R&&a[w][L[w]]==WILD)w++;double best=0;*len=0;if(WILD>=0&&WILD<NPAY){int n=w;while(n&&PAY[WILD][n]==0)n--;if(n){best=PAY[WILD][n];*len=n;}}
  if(w<R){int q=a[w][L[w]];if(q<NPAY){int n=w+1;while(n<R&&(a[n][L[n]]==q||a[n][L[n]]==WILD))n++;while(n&&PAY[q][n]==0)n--;if(n&&PAY[q][n]>best){best=PAY[q][n];*len=n;}}}return best;}
static double lines(int(*a)[Y]){double t=0;int k;for(int i=0;i<NL;i++)t+=line(a,LN[i],&k);return t/NL;}
static void draw(const double(*w)[NS]){for(int r=0;r<R;r++)for(int y=0;y<Y;y++)g[r][y]=pick(w[r],NS);}
static int count(int q){int n=0;for(int r=0;r<R;r++)for(int y=0;y<Y;y++)n+=g[r][y]==q;return n;}
int main(int c,char**av){long N=atol(av[1]);uint64_t z=strtoull(av[2],0,10)*0x9E3779B97F4A7C15ull+1;for(int i=0;i<4;i++){z+=0x9E3779B97F4A7C15ull;uint64_t q=z;q=(q^q>>30)*0xBF58476D1CE4E5B9ull;q=(q^q>>27)*0x94D049BB133111EBull;s[i]=q^q>>31;}
  double S=0,S2=0,SX=0,mx=0;long sp=0,hit=0;
  for(long it=0;it<N;it++){double t=0,sc=0;draw(W);
#if KIND==1
    int l=-1,big=0;if(rnd()<BP){l=(int)(rnd()*2);int y=(int)(rnd()*(Y-1)),q=pick(BW,NS);g[l][y]=g[l][y+1]=g[l+1][y]=g[l+1][y+1]=q;big=1;}
    if(rnd()<BP){int r=l==1?3:2+(int)(rnd()*2),y=(int)(rnd()*(Y-1)),q=pick(BW,NS);g[r][y]=g[r][y+1]=g[r+1][y]=g[r+1][y+1]=q;big=1;}
    t=lines(g);if(big){sp++;SX+=t;}
#elif KIND==2
    int u=0;for(int r=0;r<5;r++)u+=g[r][1]+1;t=lines(g)+SUMS[u];if(SUMS[u]>0){sp++;SX+=SUMS[u];}
#endif
#if KIND!=2&&KIND<7
    {int n=0;for(int r=0;r<5;r++)for(int y=0;y<Y;y++)n+=g[r][y]==SCAT;sc=SCP[n>5?5:n];}
#endif
#if KIND==3
    int v[5][Y];memcpy(v,g,sizeof g);double b=lines(v),b0=b;for(int y=0;y<Y;y++){int a=-1,e=-1;for(int r=0;r<5;r++)if(g[r][y]==WILD){if(a<0)a=r;e=r;}if(a<0||e-a<2)continue;int k[5][Y];memcpy(k,v,sizeof v);for(int r=a;r<e;r++)k[r][y]=WILD;double x=lines(k);if(x>b+1e-9){memcpy(v,k,sizeof v);b=x;}}t=b;if(b>b0){sp++;SX+=b-b0;}
#elif KIND==4
    int on[Y]={0},any=0;double b0=0;for(int i=0;i<NL;i++){int n;b0+=line(g,LN[i],&n)/NL;for(int r=0;r<n;r++)if(g[r][LN[i][r]]==WILD)on[LN[i][r]]=any=1;}t=b0;if(any){for(int y=0;y<Y;y++)if(on[y])for(int r=0;r<5;r++)g[r][y]=WILD;t=lines(g);sp++;SX+=t-b0;}
#endif
#if KIND==5
    {t=lines(g);int c[4]={g[0][0],g[0][Y-1],g[R-1][0],g[R-1][Y-1]};for(int q=0;q<NPAY;q++){int n=(c[0]==q)+(c[1]==q)+(c[2]==q)+(c[3]==q);if(n>2&&CO[q][n-3]>0){t+=CO[q][n-3];sp++;SX+=CO[q][n-3];}}}
#elif KIND==6
    {t=lines(g);int n=count(WILD);double x=n==0?1:n==1?X1:n==2?X2:X3;if(t>0&&n){sp++;SX+=t*(x-1);}t*=x;}
#elif KIND==7
    {int hold[R],k=0;for(int r=0;r<R;r++){hold[r]=0;for(int y=0;y<Y;y++)if(g[r][y]==SCAT)hold[r]=1;k+=hold[r];}int n=count(SCAT);t=lines(g)+SCP[n>5?5:n];
     if(k==2){for(int r=0;r<R;r++)if(!hold[r])for(int y=0;y<Y;y++)g[r][y]=pick(W[r],NS);n=count(SCAT);t+=lines(g)+SCP[n>5?5:n];k=0;for(int r=0;r<R;r++){int h=0;for(int y=0;y<Y;y++)h|=g[r][y]==SCAT;k+=h;}}
     if(k>2){sp++;for(int i=0;i<SPINS;i++){draw(W2);int f=0;for(int r=1;r<4;r++)for(int y=0;y<Y;y++)if(g[r][y]==WILD)f|=1<<r;double best=lines(g);int raw[R][Y];memcpy(raw,g,sizeof g);for(int m=f;m;m=(m-1)&f){memcpy(g,raw,sizeof g);for(int r=0;r<R;r++)if(m>>r&1)for(int y=0;y<Y;y++)g[r][y]=WILD;double b=lines(g);if(b>best)best=b;}t+=best;SX+=best;}}}
#elif KIND==8
    {int n=count(SCAT);t=lines(g)+SCP[n>5?5:n];if(n>2){sp++;for(int i=0;i<SPINS;i++){draw(W2);double b=lines(g);t+=b;SX+=b;}}}
#endif
    t+=sc;S+=t;S2+=t*t;if(t>0)hit++;if(t>mx)mx=t;}
  double m=S/N;printf("rtp %.6f se %.6f special %.4f every %.1f hit %.4f max %.0f sd %.1f\n",m,sqrt((S2/N-m*m)/N),SX/N,(double)N/(sp?sp:1),(double)hit/N,mx,sqrt(S2/N-m*m));}
