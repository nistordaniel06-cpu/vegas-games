// r37.07 pack N, a separately written copy of evaluators/packn.js for calibration (see calibrate-packn.py). ./p <rounds> <seed>
// KIND 1 rolling ways, 2 gold train, 3 night howl, 4 mask thief, 5 tower climb, 6 mine cart, 7 gold magnet, 8 treasure dig. BUY 1: bought rounds
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdint.h>
#include <math.h>
#include "game.h"
static uint64_t s[4]; static inline uint64_t rl(uint64_t x,int k){return x<<k|x>>(64-k);}
static inline double rnd(){uint64_t r=rl(s[1]*5,7)*9,t=s[1]<<17;s[2]^=s[0];s[3]^=s[1];s[1]^=s[2];s[0]^=s[3];s[2]^=t;s[3]=rl(s[3],45);return (r>>11)*(1.0/9007199254740992.0);}
static int ri(int n){return (int)(rnd()*n);}
static int pick(const double*w,int n){double t=0;for(int i=0;i<n;i++)t+=w[i];double x=rnd()*t;for(int i=0;i<n;i++){x-=w[i];if(x<0)return i;}return n-1;}
static double cw[2][R][NS]; static inline int pk(int m,int r){double y=rnd()*cw[m][r][NS-1];int k=0;while(cw[m][r][k]<=y)k++;return k;}
static int g[R][8],len[R];
static double ways(){double t=0;for(int q=0;q<NPAY;q++){int has=0,n=0;for(int y=0;y<len[0];y++)has|=g[0][y]==q;if(!has)continue;double w=1;for(int r=0;r<R;r++){int c=0;for(int y=0;y<len[r];y++)c+=g[r][y]==q||g[r][y]==WILD;if(!c)break;w*=c;n++;}t+=PAY[q][n]*w;}return t/DIV;}
static double lines(){double t=0;for(int i=0;i<NL;i++){int w=0;while(w<R&&g[w][LN[i][w]]==WILD)w++;if(w==R)continue;int q=g[w][LN[i][w]];if(q>=NPAY)continue;int n=w+1;while(n<R&&(g[n][LN[i][n]]==q||g[n][LN[i][n]]==WILD))n++;t+=PAY[q][n];}return t/NL;}
static void draw(int m){for(int r=0;r<R;r++){len[r]=Y;for(int y=0;y<Y;y++)g[r][y]=pk(m,r);}}
static int cnt(int q){int n=0;for(int r=0;r<R;r++)for(int y=0;y<len[r];y++)n+=g[r][y]==q;return n;}
static int floor_;
static double spin(int m,int*sc){double t=0;*sc=0;
#if KIND==1
  for(int r=0;r<R;r++){len[r]=2+pick(HT[m],5);for(int y=0;y<len[r];y++)g[r][y]=pk(m,r);}*sc=cnt(SCAT);
  for(int k=0;k<STEPS;k++){double w=ways();if(w<=0)break;t+=w;int kill[NPAY]={0},upto[NPAY]={0};
    for(int q=0;q<NPAY;q++){int has=0;for(int y=0;y<len[0];y++)has|=g[0][y]==q;if(!has)continue;int n=0;for(int r=0;r<R;r++){int c=0;for(int y=0;y<len[r];y++)c+=g[r][y]==q||g[r][y]==WILD;if(!c)break;n++;}if(PAY[q][n]>0)upto[q]=n;}
    for(int r=0;r<R;r++){int out[8],n=0;for(int y=0;y<len[r];y++){int a=g[r][y],die=0;if(a<NPAY)die=upto[a]>r;else if(a==WILD)for(int q=0;q<NPAY;q++)die|=upto[q]>r;if(!die)out[n++]=a;}int d=len[r]-n;for(int y=0;y<d;y++){int a;do a=pk(m,r);while(a==SCAT);g[r][y]=a;}for(int y=0;y<n;y++)g[r][d+y]=out[y];}}
#elif KIND==2
  draw(m);*sc=cnt(SCAT);if(m||rnd()<TP)for(int r=1;r<5;r++){g[r][Y]=pick(CARGO,NS);len[r]=Y+1;}t=ways();
#elif KIND==3
  draw(m);*sc=cnt(SCAT);if(m||rnd()<TP){int a=1+ri(4),b=1+ri(3);if(b>=a)b++;for(int y=0;y<Y;y++)g[a][y]=g[b][y]=WILD;}t=ways();
#elif KIND==4
  draw(m);*sc=cnt(SCAT);int n=cnt(WILD);if(m&&!n){g[1+ri(3)][ri(3)]=WILD;n=1;}t=lines();int gone[NS]={0};
  for(int i=0;i<n;i++){int q=0;while(q<NPAY&&!cnt(q))q++;if(q==NPAY)break;gone[q]=1;for(int r=0;r<R;r++)for(int y=0;y<Y;y++)if(g[r][y]==q){int a;do a=pk(m,r);while(a==WILD||a==SCAT||gone[a]);g[r][y]=100+a;}for(int r=0;r<R;r++)for(int y=0;y<Y;y++)if(g[r][y]>=100)g[r][y]-=100;t+=lines();}
#elif KIND==5
  draw(m);*sc=cnt(SCAT);if(m){floor_+=cnt(KEY);if(floor_>4)floor_=4;}t=lines()*(m?FL[floor_]:1);
#endif
  return t;}
int main(int c,char**av){long NN=atol(av[1]);uint64_t z=strtoull(av[2],0,10)*0x9E3779B97F4A7C15ull+1;for(int i=0;i<4;i++){z+=0x9E3779B97F4A7C15ull;uint64_t q=z;q=(q^q>>30)*0xBF58476D1CE4E5B9ull;q=(q^q>>27)*0x94D049BB133111EBull;s[i]=q^q>>31;}
  for(int m=0;m<2;m++)for(int r=0;r<R;r++){double t=0;for(int i=0;i<NS;i++)cw[m][r][i]=t+=W[m][r][i];}
  double S=0,S2=0,SB=0,mx=0;long nb=0,hit=0;
  for(long it=0;it<NN;it++){double t=0,b=0;int k;
#if KIND<6
    int on=BUY;if(!BUY){t=spin(0,&k);t+=SCP[k>6?6:k];on=k>=3;}if(on){nb++;floor_=0;for(int i=0;i<SPINS&&t+b<CAP;i++)b+=spin(1,&k);}
#else
    draw(0);k=cnt(SCAT);while(BUY&&k<TRIG){int r=ri(R),y=ri(Y);if(g[r][y]!=SCAT){g[r][y]=SCAT;k++;}}t=lines();if(k>=TRIG){nb++;
#if KIND==8
      int rocks=0,n=0;double v=0;while(rocks<3&&n<PLACES){n++;if(rnd()<LP)rocks++;else v+=VAL[pick(VW,NV)];}b=v*BY[k>5?5:k];
#else
      static double v[R][8];static int f[R][8];memset(f,0,sizeof f);int open=Y,left=3;for(int r=0;r<R;r++)for(int y=0;y<Y;y++)if(g[r][y]==SCAT){f[r][y]=1;v[r][y]=VAL[pick(VW,NV)];}   // here row 0 is the lowest and new rows come on top
#define GROW {int F=0;for(int y=0;y<open;y++){int a=1;for(int r=0;r<R;r++)a&=f[r][y];F+=a;}int o=Y+F>TOP?TOP:Y+F;if(o>open){open=o;got=1;}}
      int got=0;GROW
      while(left>0){got=0;int mr=-1,my=0;for(int r=0;r<R;r++)for(int y=0;y<open;y++)if(!f[r][y]){double x=rnd();if(x<LP){f[r][y]=1;v[r][y]=VAL[pick(VW,NV)];got=1;}else if(mr<0&&x<LP+MAG){mr=r;my=y;}}
        if(mr>=0){double a=VAL[pick(VW,NV)];for(int r=0;r<R;r++)for(int y=0;y<open;y++)if(f[r][y]){a+=v[r][y];f[r][y]=0;}f[mr][my]=1;v[mr][my]=a;got=1;}
#if KIND==6
        GROW
#endif
        int n=0;for(int r=0;r<R;r++)for(int y=0;y<open;y++)n+=f[r][y];if(n==R*TOP)break;left=got?3:left-1;}
      for(int r=0;r<R;r++)for(int y=0;y<open;y++)if(f[r][y])b+=v[r][y];
#endif
    }
#endif
    t+=b;if(t>CAP)t=CAP;S+=t;S2+=t*t;SB+=b;if(t>0)hit++;if(t>mx)mx=t;}
  double m=S/NN;printf("rtp %.6f se %.6f bonus %.4f every %.1f avg %.1f hit %.4f max %.0f sd %.1f\n",m,sqrt((S2/NN-m*m)/NN),SB/NN,(double)NN/(nb?nb:1),SB/(nb?nb:1),(double)hit/NN,mx,sqrt(S2/NN-m*m));}
