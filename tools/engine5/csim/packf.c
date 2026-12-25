// Separately written copy of evaluators/packf.js for calibration (see calibrate-packf.py). ./p <rounds> <seed>
// KIND 1 two-way, 2 lucky-hold, 3 sticky-mult, 4 gem-quake. BUY 1: only the bought free spins (KIND 4)
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdint.h>
#include <math.h>
#include "game.h"
static uint64_t s[4]; static inline uint64_t rl(uint64_t x,int k){return x<<k|x>>(64-k);}
static inline double rnd(){uint64_t r=rl(s[1]*5,7)*9,t=s[1]<<17;s[2]^=s[0];s[3]^=s[1];s[1]^=s[2];s[0]^=s[3];s[2]^=t;s[3]=rl(s[3],45);return (r>>11)*(1.0/9007199254740992.0);}
static double cw[2][R][NS]; static uint8_t al[2][R][1024];
static inline int pk(int m,int r){double x=rnd(),y=x*cw[m][r][NS-1];int k=al[m][r][(int)(x*1024)];while(cw[m][r][k]<=y)k++;return k;}
static int g[R][Y]; static void draw(int m){for(int r=0;r<R;r++)for(int y=0;y<Y;y++)g[r][y]=pk(m,r);}
static int cnt(int a){int n=0;for(int r=0;r<R;r++)for(int y=0;y<Y;y++)n+=g[r][y]==a;return n;}
#if KIND<4
static int M[R][Y];
// one line read from a side; full: 1 also counts five in a row
static inline double line(const int*L,int full,int f,int back,int*len){int a=-1,n=0;double x=0;for(int i=0;i<5;i++){int r=back?4-i:i,q=(f>>r&1)?WILD:g[r][L[r]];if(q==WILD){n++;continue;}if(q>=NPAY)break;if(a<0)a=q;if(q!=a)break;n++;}*len=0;if(a<0||n<3||(n==5&&!full))return 0;*len=n;return PAY[a][n];}
static double both(int f){double t=0;int k;for(int i=0;i<NL;i++)t+=line(LN[i],1,f,0,&k)+line(LN[i],0,f,1,&k);return t/NL;}
#endif
#if KIND==1
static int linking(int held){int keep=0;for(int r=1;r<4;r++)if(!(held>>r&1))for(int y=0;y<Y;y++)if(g[r][y]==WILD)keep|=1<<r;for(int i=0;i<4&&keep;i++){double b=both(held|keep);int nx=0;for(int r=1;r<4;r++)if(keep>>r&1&&both(held|(keep&~(1<<r)))<b-1e-9)nx|=1<<r;if(nx==keep)break;keep=nx;}return keep;}
#endif
#if KIND==4
static double sp[49];static int st[49],seen[49];
static double quake(int m){double t=0;draw(m);for(int n=0;n<STEPS;n++){int gone[49]={0},any=0;memset(seen,0,sizeof seen);for(int c=0;c<49;c++){int a=g[c/7][c%7];if(a>=NPAY||seen[c])continue;int top=0,n2=0,L[49];st[top++]=c;seen[c]=1;while(top){int q=st[--top];L[n2++]=q;int r=q/7,y=q%7,d[4]={r<6?q+7:-1,r?q-7:-1,y<6?q+1:-1,y?q-1:-1};for(int j=0;j<4;j++)if(d[j]>=0&&!seen[d[j]]&&g[d[j]/7][d[j]%7]==a){seen[d[j]]=1;st[top++]=d[j];}}
   if(n2<5)continue;any=1;double x=0;for(int j=0;j<n2;j++){if(sp[L[j]]>1)x+=sp[L[j]];gone[L[j]]=1;}int k=n2>=15?5:(n2-5)/2;t+=PAY[a][k]*(x>0?x:1);}
  if(!any)break;for(int c=0;c<49;c++)if(gone[c])sp[c]=sp[c]==0?1:sp[c]*2>SPMAX?SPMAX:sp[c]*2;
  for(int r=0;r<7;r++){int k=6;for(int y=6;y>=0;y--)if(!gone[r*7+y])g[r][k--]=g[r][y];for(;k>=0;k--){int q;do q=pk(m,r);while(q==SCAT);g[r][k]=q;}}}return t;}
#endif
int main(int c,char**av){long N=atol(av[1]);uint64_t z=strtoull(av[2],0,10)*0x9E3779B97F4A7C15ull+1;for(int i=0;i<4;i++){z+=0x9E3779B97F4A7C15ull;uint64_t q=z;q=(q^q>>30)*0xBF58476D1CE4E5B9ull;q=(q^q>>27)*0x94D049BB133111EBull;s[i]=q^q>>31;}
  for(int m=0;m<2;m++)for(int r=0;r<R;r++){double t=0;for(int i=0;i<NS;i++)cw[m][r][i]=t+=W[m][r][i];for(int i=0;i<1024;i++){int k=0;while(k<NS-1&&cw[m][r][k]<=i/1024.0*t)k++;al[m][r][i]=k;}}
  double S=0,S2=0,SB=0,mx=0;long nb=0,hit=0;
  for(long it=0;it<N;it++){double t=0,b=0;
#if KIND==1
    draw(0);int n=cnt(SCAT);t=both(linking(0))+SCP[n>5?5:n];if(n>=3){nb++;int aw=SPINS;for(int k=1;k<=aw;k++){draw(1);int f=1<<(1+(int)(rnd()*3));f|=linking(f);int q=cnt(SCAT);b+=both(f)+SCP[q>5?5:q];if(q>=3&&aw+SPINS<=FMAX)aw+=SPINS;}}
#elif KIND==2
    draw(0);int n=cnt(SCAT);double sc=SCP[n>5?5:n],w=0;int H[R][Y];
    #define EV(v) v=0;memset(H,0,sizeof H);for(int i=0;i<NL;i++){int k;double p=line(LN[i],1,0,0,&k);if(k){v+=p;for(int r=0;r<k;r++)H[r][LN[i][r]]=1;}}
    EV(w) for(int k=0;w>0&&k<15;k++){int h=0;for(int r=0;r<R;r++)for(int y=0;y<Y;y++)h+=H[r][y];if(h==15)break;if(!k)nb++;for(int r=0;r<R;r++)for(int y=0;y<Y;y++)if(!H[r][y])g[r][y]=pk(1,r);double v;EV(v)int up=v>w+1e-9;w=v;if(!up)break;}t=w/NL+sc;
#elif KIND==3
    draw(0);memset(M,0,sizeof M);
    #define WL(v) for(int r=1;r<4;r++)for(int y=0;y<Y;y++)if(g[r][y]==WILD&&!M[r][y])M[r][y]=rnd()*(M2+M3)<M2?2:3;for(int i=0;i<NL;i++){int k;double p=line(LN[i],1,0,0,&k);if(k){int x=0;for(int r=0;r<k;r++)x+=M[r][LN[i][r]];v+=p/NL*(x?x:1);}}
    WL(t) int n=cnt(SCAT);t+=SCP[n];if(n>=3){nb++;memset(M,0,sizeof M);for(int k=0;k<SPINS&&t+b<CAP;k++){draw(1);for(int r=1;r<4;r++)for(int y=0;y<Y;y++)if(M[r][y])g[r][y]=WILD;WL(b)}}
#else
    int on=BUY;if(!BUY){memset(sp,0,sizeof sp);double q=0;/* the scatters are counted on the first screen */ int keep[7][7];uint64_t z0[4];memcpy(z0,s,sizeof s);draw(0);int n=cnt(SCAT);memcpy(s,z0,sizeof s);q=quake(0);t=(q>CAP?CAP:q)+SCP[n>5?5:n];on=n>=3;}
    if(on){nb++;memset(sp,0,sizeof sp);for(int k=0;k<SPINS&&t+b<CAP;k++)b+=quake(1);}
#endif
    t+=b;if(t>CAP)t=CAP;S+=t;S2+=t*t;SB+=b;if(t>0)hit++;if(t>mx)mx=t;}
  double m=S/N;printf("rtp %.6f se %.6f bonus %.4f every %.1f avg %.1f hit %.4f max %.0f sd %.1f\n",m,sqrt((S2/N-m*m)/N),SB/N,(double)N/(nb?nb:1),SB/(nb?nb:1),(double)hit/N,mx,sqrt(S2/N-m*m));}
