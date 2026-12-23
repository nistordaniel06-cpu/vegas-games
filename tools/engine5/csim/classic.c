// Fast, separately written copy of evaluators/classics.js for calibration (see calibrate-classic.py). Usage: ./p <rounds> <seed>
// KIND 1 full-screen, 2 stacked-reels, 3 star-return, 4 dice-toss, 5 fortune-wheel, 6 triple-free, 7 third-reel, 8 queen-free, 9 splash-wild, 10 small-ways, 11 choice-free, 12 coin-lock, 13 joker-reels, 14 chilli-reels,
// 15 crown-deal (OPT 1-3: that many bought Crown reels, 4: sure win), 16 hot-six, 17 cash-ringer, 18 streak
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdint.h>
#include <math.h>
#include "game.h"
static uint64_t s[4]; static inline uint64_t rl(uint64_t x,int k){return x<<k|x>>(64-k);}
static inline double rnd(){uint64_t r=rl(s[1]*5,7)*9,t=s[1]<<17;s[2]^=s[0];s[3]^=s[1];s[1]^=s[2];s[0]^=s[3];s[2]^=t;s[3]=rl(s[3],45);return (r>>11)*(1.0/9007199254740992.0);}
static double cw[REELS][NS]; static int g[REELS][ROWS];
static inline int pk(const double*w,int n){double t=0;for(int i=0;i<n;i++)t+=w[i];double x=rnd()*t;int k=0;while(k<n-1&&x>=w[k])x-=w[k++];return k;}
static void draw(void){for(int r=0;r<REELS;r++)for(int y=0;y<ROWS;y++){double x=rnd()*cw[r][NS-1];int k=0;while(cw[r][k]<=x)k++;g[r][y]=k;}}
static int count(int q){int n=0;for(int r=0;r<REELS;r++)for(int y=0;y<ROWS;y++)n+=g[r][y]==q;return n;}
// one line: every paying symbol is tried; mask = reels that count as wild
static double line(int l,int mask,int back){int v[REELS];for(int i=0;i<REELS;i++){int r=back?REELS-1-i:i;v[i]=(mask>>r&1)?WILD:g[r][L[l][i]];}
  int lead=0;while(lead<REELS&&v[lead]==WILD)lead++;double b=0;if(WILD>=0&&WILD<NPAY)b=PAY[WILD][lead];
  if(lead<REELS&&v[lead]<NPAY){int a=v[lead],n=lead;while(n<REELS&&(v[n]==a||v[n]==WILD))n++;if(back&&n==REELS)return 0;if(PAY[a][n]>b)b=PAY[a][n];}
  return b;}
static double lines(int mask){double t=0;for(int l=0;l<NL;l++)t+=line(l,mask,0);return t/NL;}
static double both(int m){double t=0;for(int l=0;l<NL;l++)t+=line(l,m,0)+line(l,m,1);return t/NL;}
// ifHelps: a reel with a wild fills only when that adds to the line pay
static int linking(void){int k=0;for(int r=0;r<REELS;r++)for(int y=0;y<ROWS;y++)if(g[r][y]==WILD)k|=1<<r;for(int i=0;i<4&&k;i++){double p=lines(k);int nx=0;for(int r=0;r<REELS;r++)if(k>>r&1&&lines(k&~(1<<r))<p-1e-9)nx|=1<<r;if(nx==k)break;k=nx;}return k;}
// lines without symbol `ex`; a line that uses a wild counts WM times
static double qlines(int ex){double t=0;for(int l=0;l<NL;l++){int a=-1,n=0,w=0;for(;n<REELS;n++){int x=g[n][L[l][n]];if(x==WILD){w++;continue;}if(a<0){if(x>=NPAY||x==ex){a=-2;break;}a=x;}else if(x!=a)break;}if(a>=0){double p=PAY[a][n];t+=w?p*WM:p;}}return t/NL;}
static double scp(int n){return SCP[n>5?5:n];}
static void stack(void){int o=STSYM;if(o<0&&STONE)o=pk(STW,NPAY);for(int r=0;r<REELS;r++)if(rnd()<STP[r]){int a=o>=0?o:pk(STW,NPAY);for(int y=0;y<ROWS;y++)g[r][y]=a;}}
int main(int c,char**v){long N=atol(v[1]);uint64_t z=strtoull(v[2],0,10)*0x9E3779B97F4A7C15ull+1;for(int i=0;i<4;i++){z+=0x9E3779B97F4A7C15ull;uint64_t q=z;q=(q^q>>30)*0xBF58476D1CE4E5B9ull;q=(q^q>>27)*0x94D049BB133111EBull;s[i]=q^q>>31;}
  for(int r=0;r<REELS;r++){double t=0;for(int i=0;i<NS;i++)cw[r][i]=t+=W[r][i];}
  double S=0,S2=0,SB=0,mx=0;long nb=0,hit=0,big=0;
  for(long it=0;it<N;it++){double t=0,b=0;draw();
#if KIND==1
    stack();t=lines(0);int f=1;for(int r=0;r<REELS;r++)for(int y=0;y<ROWS;y++)f&=g[r][y]==g[0][0];if(f){t*=FULLX;nb++;b=t;t=0;}
#elif KIND==2
    stack();t=lines(0)+scp(count(SCAT));
#elif KIND==3
    int h=0;for(int n=0;n<=RMAX;n++){if(n)draw();int k=0;for(int r=0;r<REELS;r++)if(!(h>>r&1))for(int y=0;y<ROWS;y++)if(g[r][y]==WILD)k|=1<<r;
      for(int i=0;i<4&&k;i++){double p=both(h|k);int nx=0;for(int r=0;r<REELS;r++)if(k>>r&1&&both(h|(k&~(1<<r)))<p-1e-9)nx|=1<<r;if(nx==k)break;k=nx;}
      h|=k;double p=both(h);if(n)b+=p;else{t=p;if(k)nb++;}if(!k)break;}
#elif KIND==4
    t=lines(0);int n=count(SCAT);if(n>=3){nb++;int a=1+(int)(rnd()*6),d=1+(int)(rnd()*6);b=(a+d)*(a==d?DBL:1)*SCP[n>5?5:n];}
#elif KIND==5
    t=lines(0);if(count(SCAT)>=3){nb++;b=WX[pk(WW,NW)];}
#elif KIND==6
    int n=count(SCAT),h=EXPW?linking():0;t=lines(h)+scp(n);if(n>=3){nb++;int aw=SPB[n>5?5:n];for(int i=1;i<=aw;i++){draw();n=count(SCAT);if(n>=3){aw+=SPB[n>5?5:n];if(aw>FMAX)aw=FMAX;}h=EXPW?linking():0;b+=(lines(h)+scp(n))*FX;}}
#elif KIND==8
    int n=count(SCAT);t=qlines(-1)+scp(n);if(n>=3){nb++;int aw=SPB[n>5?5:n],e=pk(XW,NPAY);for(int i=1;i<=aw;i++){draw();n=count(SCAT);if(n>=3){aw+=SPB[n>5?5:n];if(aw>FMAX)aw=FMAX;}
      int rr=0;for(int r=0;r<REELS;r++){int f=0;for(int y=0;y<ROWS;y++)f|=g[r][y]==e;rr+=f;}b+=qlines(e)+scp(n)+(rr>=3?PAY[e][rr]:0);}}
#elif KIND==9
    int o[REELS][ROWS];memcpy(o,g,sizeof g);for(int r=0;r<REELS;r++)for(int y=0;y<ROWS;y++)if(o[r][y]==WILD){for(int a=r-1;a<=r+1;a++)for(int c_=y-1;c_<=y+1;c_++)if(a>=0&&a<REELS&&c_>=0&&c_<ROWS)g[a][c_]=WILD;}
    double p=lines(0);if(count(WILD)){nb++;b=p;}else t=p;
#elif KIND==10
    stack();int f=1,fl=0;for(int r=0;r<REELS;r++)for(int y=0;y<ROWS;y++)f&=g[r][y]==g[0][0];for(int y=0;y<ROWS;y++)fl+=g[1][y]==WILD;
    for(int a=0;a<NPAY;a++){int c0=0,c1=0,c2=0;for(int y=0;y<ROWS;y++){c0+=g[0][y]==a;c1+=g[1][y]==a;c2+=g[2][y]==a;}t+=PAY[a][3]*c0*(c1+fl*WM)*c2/WDIV;}if(f){nb++;b=t*FULLX;t=0;}
#elif KIND==11
    int n=count(SCAT);t=lines(0)+scp(n);if(n>=3){nb++;int o=OPT>=0?OPT:(int)(it%3),aw=OB[o][n>5?5:n];for(int i=1;i<=aw;i++){draw();n=count(SCAT);if(n>=3&&aw+EXTRA<=FMAX)aw+=EXTRA;b+=(lines(0)+scp(n))*OM[o];}}
#elif KIND==12
    t=lines(0);if(count(SCAT)>=COINS){nb++;double sum[REELS]={0};int on[REELS][ROWS],c_[REELS]={0};for(int r=0;r<REELS;r++)for(int y=0;y<ROWS;y++)if((on[r][y]=g[r][y]==SCAT)){sum[r]+=CV[pk(CVW,NCV)];c_[r]++;}
      for(int q=0;q<CSPINS;q++)for(int r=0;r<REELS;r++)for(int y=0;y<ROWS;y++)if(!on[r][y]&&rnd()<LAND){on[r][y]=1;c_[r]++;sum[r]+=CV[pk(CVW,NCV)];}
      for(int r=0;r<REELS;r++)b+=sum[r]*(c_[r]==ROWS?CMULT:1);}
#elif KIND==13
    int h=0;for(int r=0;r<REELS;r++)for(int y=0;y<ROWS;y++)if(g[r][y]==WILD)h|=1<<r;if(__builtin_popcount(h)==2){nb++;t=lines(h);draw();b=lines(h);}else t=lines(0);
#elif KIND==14
    int n=count(SCAT);t=lines(0)+scp(n);if(n>=3){nb++;int aw=SPB[n>5?5:n];for(int i=1;i<=aw;i++){draw();n=count(SCAT);if(n>=3){aw+=SPB[n>5?5:n];if(aw>FMAX)aw=FMAX;}
      int h=0;for(int r=0;r<REELS;r++)for(int y=0;y<ROWS;y++)if(g[r][y]==WILD)h|=1<<r;double p=0;
      for(int l=0;l<NL;l++){int a=-1,m=0,x=0;for(;m<REELS;m++){int e=h>>m&1?WILD:g[m][L[l][m]];if(e==WILD){x++;continue;}if(a<0){if(e>=NPAY)break;a=e;}else if(e!=a)break;}if(a>=0)p+=PAY[a][m]*(1<<x);}
      b+=p/NL+scp(n);}}
#elif KIND==15
    if(OPT>=1&&OPT<=3){int on[3]={0,0,0};for(int q=0;q<OPT;){int a=(int)(rnd()*3);if(!on[a]){on[a]=1;q++;g[a+1][(int)(rnd()*ROWS)]=WILD;}}int h=0;for(int r=1;r<4;r++)for(int y=0;y<ROWS;y++)if(g[r][y]==WILD)h|=1<<r;t=lines(h)+scp(count(SCAT));}
    else{double p=lines(linking());if(OPT==4)while(p<=0){draw();p=lines(linking());}t=p+scp(count(SCAT));}
#elif KIND==16
    int n=count(SCAT);t=lines(linking())+SCP[n>6?6:n];
#elif KIND==17
    t=lines(0);{double v=0;int q=count(SCAT),e=count(BELL);for(int i=0;i<q;i++)v+=CV[pk(CVW,NCV)];if(q&&e){nb++;b=v*e;}}
#elif KIND==18
    t=lines(0);{double p=t;for(int q=1;p>0;q++){if(q==1)nb++;draw();p=lines(0)*SX[q<NX?q:NX-1];b+=p;}}
#elif KIND==7
    #define ANY(a) (a>=ANY0&&a<ANY0+3)
    for(int q=0;q<2;q++){int a=g[0][1],e=g[1][1],f=g[2][1];double p=lines(0);if(ANY(a)&&ANY(e)&&ANY(f)&&p<ANYX)p=ANYX;if(q)b=p;else t=p;if(q||p>0||a!=e)break;nb++;int k0[ROWS],k1[ROWS];memcpy(k0,g[0],sizeof k0);memcpy(k1,g[1],sizeof k1);draw();memcpy(g[0],k0,sizeof k0);memcpy(g[1],k1,sizeof k1);}
#endif
    t+=b;S+=t;S2+=t*t;SB+=b;if(t>0)hit++;if(t>=20)big++;if(t>mx)mx=t;}
  double m=S/N;printf("rtp %.5f se %.5f bonus %.4f every %.1f avg %.1f hit %.4f max %.0f sd %.2f 20x 1in%.0f\n",m,sqrt((S2/N-m*m)/N),SB/N,(double)N/(nb?nb:1),SB/(nb?nb:1),(double)hit/N,mx,sqrt(S2/N-m*m),(double)N/(big?big:1));}
