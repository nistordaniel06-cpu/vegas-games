// r37.06 pack M, a separately written copy of evaluators/packm.js for calibration (see calibrate-packm.py). ./p <rounds> <seed>
// KIND 1 twin tables, 2 ring of sevens, 3 sugar trail, 4 honey hive. BUY 1: only the bought free spins (KIND 3 and 4)
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdint.h>
#include <math.h>
#include "game.h"
static uint64_t s[4]; static inline uint64_t rl(uint64_t x,int k){return x<<k|x>>(64-k);}
static inline double rnd(){uint64_t r=rl(s[1]*5,7)*9,t=s[1]<<17;s[2]^=s[0];s[3]^=s[1];s[1]^=s[2];s[0]^=s[3];s[2]^=t;s[3]=rl(s[3],45);return (r>>11)*(1.0/9007199254740992.0);}
static double cw[2][R][NS]; static inline int pk(int m,int r){double y=rnd()*cw[m][r][NS-1];int k=0;while(cw[m][r][k]<=y)k++;return k;}
static int ri(int n){return (int)(rnd()*n);}
#if KIND<3
static int g[R][Y];
static double line(int(*a)[Y],const int*L){int w=0;while(w<R&&a[w][L[w]]==WILD)w++;double b=0;if(WILD<NPAY){int n=w;while(n&&PAY[WILD][n]==0)n--;if(n)b=PAY[WILD][n];}if(w<R){int q=a[w][L[w]];if(q<NPAY){int n=w+1;while(n<R&&(a[n][L[n]]==q||a[n][L[n]]==WILD))n++;while(n&&PAY[q][n]==0)n--;if(n&&PAY[q][n]>b)b=PAY[q][n];}}return b;}
static double lines(int(*a)[Y]){double t=0;for(int i=0;i<NL;i++)t+=line(a,LN[i]);return t/NL;}
#else
static int NB[64][7],N,TOP[R],g[64],st[64],col[64];   // the places are numbered column by column
static void build(){N=0;int id[R][16];memset(id,-1,sizeof id);for(int r=0;r<R;r++){TOP[r]=N;for(int y=0;y<LEN[r];y++){id[r][y]=N;col[N]=r;N++;}}
  for(int r=0;r<R;r++)for(int y=0;y<LEN[r];y++){int n=0,*o=NB[id[r][y]];
#define A(c,d) if((c)>=0&&(c)<R&&(d)>=0&&(d)<LEN[c])o[++n]=id[c][d];
    A(r,y-1)A(r,y+1)
#if KIND==3
    A(r-1,y)A(r+1,y)
#else
    for(int k=-1;k<2;k+=2){int c=r+k;if(c<0||c>=R)continue;int up=LEN[c]>LEN[r];A(c,y-!up)A(c,y+up)}
#endif
    o[0]=n;}}
static int isw(int q){return q==WILD||q==WALK;}
static double pay(int*gone){double t=0;memset(gone,0,N*sizeof(int));static int mark[64];memset(mark,0,sizeof mark);int m=0;
  for(int c=0;c<N;c++){int q=g[c];if(q>=NPAY||mark[c]<0)continue;m++;int top=0,n=0,L[64],h=0;st[top++]=c;mark[c]=-1;static int wm[64];if(m==1)memset(wm,0,sizeof wm);
    while(top){int k=st[--top];L[n++]=k;if(g[k]==WILD)h++;for(int j=1;j<=NB[k][0];j++){int d=NB[k][j];if(g[d]==q&&mark[d]>=0){mark[d]=-1;st[top++]=d;}else if(isw(g[d])&&wm[d]!=m){wm[d]=m;st[top++]=d;}}}
    int k=-1;for(int j=0;j<6;j++)if(n>=TIER[j])k=j;if(k<0)continue;double x=1;
#if KIND==4
    for(int j=0;j<h&&x<HMAX;j++)x*=2;
#endif
    t+=PAY[q][k]*x;for(int j=0;j<n;j++)if(g[L[j]]!=WALK)gone[L[j]]=1;}
  return t;}
static double cascade(int set,int*sc){double t=0;for(int c=0;c<N;c++)g[c]=pk(set,col[c]);*sc=0;for(int c=0;c<N;c++)*sc+=g[c]==SCAT;
#if KIND==3
  for(int i=0;i<(set?WF:WB);i++){int c;do c=ri(N);while(g[c]==SCAT||g[c]==WALK);g[c]=WALK;}
#endif
  for(int n=0;n<STEPS;n++){int gone[64];double w=pay(gone);if(w<=0)break;t+=w;
    for(int r=0;r<R;r++){int k=LEN[r]-1;for(int y=k;y>=0;y--)if(!gone[TOP[r]+y])g[TOP[r]+k--]=g[TOP[r]+y];for(;k>=0;k--){int q;do q=pk(set,r);while(q==SCAT);g[TOP[r]+k]=q;}}
#if KIND==3
    int at[8],m=0;for(int c=0;c<N;c++)if(g[c]==WALK)at[m++]=c;for(int i=0;i<m;i++){int o[6],n2=0,c=at[i];for(int j=1;j<=NB[c][0];j++){int d=NB[c][j];if(g[d]!=WALK&&g[d]!=SCAT)o[n2++]=d;}if(n2){g[o[ri(n2)]]=WALK;g[c]=WILD;}}
#endif
  }return t;}
#endif
int main(int c,char**av){long NN=atol(av[1]);uint64_t z=strtoull(av[2],0,10)*0x9E3779B97F4A7C15ull+1;for(int i=0;i<4;i++){z+=0x9E3779B97F4A7C15ull;uint64_t q=z;q=(q^q>>30)*0xBF58476D1CE4E5B9ull;q=(q^q>>27)*0x94D049BB133111EBull;s[i]=q^q>>31;}
  for(int m=0;m<2;m++)for(int r=0;r<R;r++){double t=0;for(int i=0;i<NS;i++)cw[m][r][i]=t+=W[m][r][i];}
#if KIND>2
  build();
#endif
  double S=0,S2=0,SB=0,mx=0;long nb=0,hit=0;
  for(long it=0;it<NN;it++){double t=0,b=0;
#if KIND==1
    for(int r=0;r<R;r++)for(int y=0;y<Y;y++)g[r][y]=pk(0,r);int n=0;for(int r=0;r<R;r++)for(int y=0;y<Y;y++)n+=g[r][y]==SCAT;int v[R][Y];for(int r=0;r<R;r++)for(int y=0;y<Y;y++)v[r][y]=g[r][y]!=SCAT&&g[r][(y+3)%6]==WILD?WILD:g[r][y];double a=lines(g);t=lines(v);b=t-a;t=a;if(b>0)nb++;t+=SCP[n>6?6:n];
#elif KIND==2
    for(int r=0;r<R;r++)for(int y=0;y<Y;y++)g[r][y]=pk(0,r);for(int n=0;n<=TURNS;n++){double w=lines(g);if(w<=0)break;if(n){b+=w;}else{t=w;nb++;}
      int q=g[0][1];g[0][1]=g[0][2];g[0][2]=g[1][2];g[1][2]=g[2][2];g[2][2]=g[2][1];g[2][1]=g[2][0];g[2][0]=g[1][0];g[1][0]=g[0][0];g[0][0]=q;}
#else
    int k,on=BUY;if(!BUY){t=cascade(0,&k);if(t>CAP)t=CAP;t+=SCP[k>6?6:k];on=k>=3;}if(on){nb++;for(int i=0;i<SPINS&&t+b<CAP;i++)b+=cascade(1,&k);}
#endif
    t+=b;if(t>CAP)t=CAP;S+=t;S2+=t*t;SB+=b;if(t>0)hit++;if(t>mx)mx=t;}
  double m=S/NN;printf("rtp %.6f se %.6f bonus %.4f every %.1f avg %.1f hit %.4f max %.0f sd %.1f\n",m,sqrt((S2/NN-m*m)/NN),SB/NN,(double)NN/(nb?nb:1),SB/(nb?nb:1),(double)hit/NN,mx,sqrt(S2/NN-m*m));}
