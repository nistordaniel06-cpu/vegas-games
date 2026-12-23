// KIND 4 = growing multiplier, 5 = wild respins, 6 = walking wilds, 7 = ways with falling symbols (evaluators/collection.js)
// KIND 8 = symbols forged into the top one, 9 = mystery shields, 10 = both ways with rewinds, 11 = giant symbol (collection3.js)
// KIND 12 = wilds with multipliers, 13 = climbing pawns, 14 = ways with twin reels, 15 = touching clusters with a rising multiplier (collection4.js)
// Fast copies of three rule sets for calibration (see calibrate-pack.py): KIND 1 = lines with free spins and a special
// symbol (StandardLineEvaluator), 2 = lines with wilds that stay in the free spins (StickyWildEvaluator), 3 = pay anywhere
// with tumbles and multipliers (ClusterScatterEvaluator). Usage: ./p <rounds> <seed> <knob: scatter weight of the base game>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdint.h>
#include <math.h>
#include "game.h"
#define SPINS SPB[sc>SCTOP?SCTOP:sc]   /* free spins by number of scatters */
static uint64_t s[4]; static inline uint64_t rl(uint64_t x,int k){return x<<k|x>>(64-k);}
static inline double rnd(){uint64_t r=rl(s[1]*5,7)*9,t=s[1]<<17;s[2]^=s[0];s[3]^=s[1];s[1]^=s[2];s[0]^=s[3];s[2]^=t;s[3]=rl(s[3],45);return (r>>11)*(1.0/9007199254740992.0);}
static double cw[2][6][NS],rw[2][NS],rr[2][6][NS]; static int g[6][5];
static inline int pick(double*c){double x=rnd()*c[NS-1];int k=0;while(c[k]<=x)k++;return k;}
static void draw(int m){for(int r=0;r<REELS;r++)for(int y=0;y<ROWS;y++)g[r][y]=pick(cw[m][r]);}
static int count(int q){int n=0;for(int r=0;r<REELS;r++)for(int y=0;y<ROWS;y++)n+=g[r][y]==q;return n;}
static double scp(int n){if(n>SCTOP)n=SCTOP;return SCP[n];}
#if KIND==7||KIND==14
static double ways(void){double t=0;for(int a=0;a<NPAY;a++){int w=1,n=0,first=0;for(;n<5;n++){int c=0;for(int y=0;y<ROWS;y++){c+=g[n][y]==a||g[n][y]==WILD;if(!n)first+=g[0][y]==a;}if(!c||!first)break;w*=c;}if(n>=3)t+=PAY[a][n]*w;}return t/WDIV;}
#endif
#if KIND==14
#elif KIND==7
static int PRE=0;static double casc(int m){double t=0;if(PRE)PRE=0;else draw(m);for(int n=0;n<40;n++){double p=ways();if(p<=0)break;t+=p*LAD[m][n<4?n:3];int rm[NS]={0},len[NS]={0};for(int a=0;a<NPAY;a++){int k=0,f=0;for(int y=0;y<ROWS;y++)f|=g[0][y]==a;if(!f)continue;for(;k<5;k++){int c=0;for(int y=0;y<ROWS;y++)c|=g[k][y]==a||g[k][y]==WILD;if(!c)break;}if(k>=3){rm[a]=1;len[a]=k;}}
  int wl=0;for(int a=0;a<NPAY;a++)if(rm[a]&&len[a]>wl)wl=len[a];for(int r=0;r<5;r++){int k=ROWS-1;for(int y=ROWS-1;y>=0;y--){int s_=g[r][y],go=s_==WILD?r<wl:(s_<NPAY&&rm[s_]&&r<len[s_]);if(!go)g[r][k--]=s_;}for(;k>=0;k--)g[r][k]=pick(rr[m][r]);}}return t;}
#elif KIND==15
static double clus(int*gone){double t=0;int seen[30]={0};memset(gone,0,30*sizeof(int));for(int i=0;i<30;i++){int a=g[i/5][i%5];if(a>=NPAY||seen[i])continue;int st[30],sp=0,list[30],n=0,in[30]={0};st[sp++]=i;in[i]=1;while(sp){int k=st[--sp];list[n++]=k;int r=k/5,y=k%5,nb[4]={r<5?k+5:-1,r>0?k-5:-1,y<4?k+1:-1,y>0?k-1:-1};for(int j=0;j<4;j++){int q=nb[j];if(q<0||in[q])continue;int x=g[q/5][q%5];if(x==a||x==WILD){in[q]=1;st[sp++]=q;}}}
  for(int j=0;j<n;j++)if(g[list[j]/5][list[j]%5]==a)seen[list[j]]=1;double p=PAY[a][n];if(p>0){t+=p;for(int j=0;j<n;j++)gone[list[j]]=1;}}return t;}
static double tide(int m,int*x){double t=0;int go[30];for(int n=0;n<40;n++){double p=clus(go);if(p<=0)break;t+=p**x;if(m&&*x<MMAX)++*x;for(int r=0;r<6;r++){int k=4;for(int y=4;y>=0;y--)if(!go[r*5+y])g[r][k--]=g[r][y];for(;k>=0;k--)g[r][k]=pick(rr[m][r]);}}return t;}
#elif KIND!=3&&KIND!=14
static double lines(int k,int ex){double t=0;for(int l=0;l<NL;l++){int a=-1,n=0;for(;n<5;n++){int x=(k>>n&1)?WILD:g[n][L[l][n]];if(x==WILD)continue;if(a<0){if(x>=NPAY||x==ex){a=-2;break;}a=x;}else if(x!=a)break;}if(a>=0&&n>=3)t+=PAY[a][n];}return t/NL;}
#endif
#if KIND==9||KIND==11||KIND==12||KIND==14
static inline int wpick(){double x=rnd()*GT;int k=0;while(k<NG-1&&x>=GW[k])x-=GW[k++];return k;}
#endif
#if KIND==9
static void myst(void){if(!count(EXTRA))return;int a=wpick();for(int r=0;r<5;r++)for(int y=0;y<ROWS;y++)if(g[r][y]==EXTRA)g[r][y]=a;}
#endif
#if KIND==10
static double both(void){double t=0;for(int d=0;d<2;d++)for(int l=0;l<NL;l++){int a=-1,n=0;for(;n<5;n++){int x=g[d?4-n:n][L[l][n]];if(x==WILD)continue;if(a<0){if(x>=NPAY){a=-2;break;}a=x;}else if(x!=a)break;}if(a>=0&&n>=3&&!(d&&n==5))t+=PAY[a][n];}return t/NL;}
#endif
#if KIND==3
static inline int pick2(){double x=rnd()*BT;int k=0;while(k<NB-1&&x>=BW[k])x-=BW[k++];return k;}
#endif
int main(int c,char**v){long N=atol(v[1]);uint64_t z=strtoull(v[2],0,10)*0x9E3779B97F4A7C15ull+1;double kn=atof(v[3]);
  for(int i=0;i<4;i++){z+=0x9E3779B97F4A7C15ull;uint64_t q=z;q=(q^q>>30)*0xBF58476D1CE4E5B9ull;q=(q^q>>27)*0x94D049BB133111EBull;s[i]=q^q>>31;}
  for(int m=0;m<2;m++)for(int r=0;r<REELS;r++){double t=0,u=0;for(int i=0;i<NS;i++){double w=(i==KNOB&&(m==0||KNOBFREE)&&(KNOB==SCAT||W[m][r][i]>0))?kn:W[m][r][i];t+=w;cw[m][r][i]=t;if(i!=SCAT)u+=w;if(!r)rw[m][i]=u;rr[m][r][i]=u;}}
  double S=0,S2=0,SB=0,mx=0;long nb=0,hit=0;
  for(long it=0;it<N;it++){double t=0,b=0;
#if KIND==3
    int fs=0;for(int sp=0;sp==0||fs>0;sp++){int m=sp>0;if(m)fs--;double bv[6][5];draw(m);for(int r=0;r<6;r++)for(int y=0;y<5;y++)bv[r][y]=g[r][y]==BOMB?BV[pick2()]:0;
      int sc=count(SCAT);double raw=0;for(;;){int n[NS]={0};for(int r=0;r<6;r++)for(int y=0;y<5;y++)n[g[r][y]]++;int any=0;for(int a=0;a<NPAY;a++)if(n[a]>=8){any=1;raw+=PAY[a][n[a]>=12?2:n[a]>=10?1:0];}if(!any)break;
        for(int r=0;r<6;r++){int k=4;for(int y=4;y>=0;y--)if(!(g[r][y]<NPAY&&n[g[r][y]]>=8)){g[r][k]=g[r][y];bv[r][k--]=bv[r][y];}for(;k>=0;k--){int q=pick(rw[m]);g[r][k]=q;bv[r][k]=q==BOMB?BV[pick2()]:0;}}}
      double bs=0;for(int r=0;r<6;r++)for(int y=0;y<5;y++)if(g[r][y]==BOMB)bs+=bv[r][y];double w=raw*(raw>0&&bs>0?bs:1)+scp(sc);
      if(!m){t=w;if(sc>=4){nb++;fs=SPINS;}}else{b+=w;if(sc>=3)fs+=5;}}
#else
#if KIND==7
    draw(0);
    /* the scatters are counted on the first screen, so casc() is fed the same draw */
    {static int keep[6][5];memcpy(keep,g,sizeof g);int sc=count(SCAT);t=scp(sc);uint64_t sv[4];(void)sv;memcpy(g,keep,sizeof g);PRE=1;t+=casc(0);if(sc>=3){nb++;for(int n=0;n<SPINS;n++)b+=casc(1);}}
#else
    draw(0);int k=0;
#if KIND==4
    t=lines(0,-1);int sc=count(SCAT);t+=scp(sc);if(sc>=3){nb++;int mu=1;for(int n=0;n<SPINS;n++){draw(1);mu+=count(WILD);if(mu>MMAX)mu=MMAX;b+=lines(0,-1)*mu;}}
#elif KIND==5
    for(int r=1;r<4;r++)for(int y=0;y<ROWS;y++)if(g[r][y]==WILD)k|=1<<r;t=lines(k,-1)+scp(count(SCAT));if(k){nb++;int left=1;for(int n=0;left&&n<RMAX;n++){left=0;draw(0);for(int r=0;r<5;r++)if(k>>r&1)for(int y=0;y<ROWS;y++)g[r][y]=WILD;int k0=k;for(int r=1;r<4;r++)for(int y=0;y<ROWS;y++)if(g[r][y]==WILD)k|=1<<r;if(k!=k0)left=1;b+=lines(k,-1)+scp(count(SCAT));}}
#elif KIND==6
    t=lines(0,-1);int sc=count(SCAT);t+=scp(sc);if(sc>=3){nb++;int h=0;for(int n=0;n<SPINS;n++){h>>=1;draw(1);int w=h;for(int r=0;r<5;r++)for(int y=0;y<ROWS;y++)if(g[r][y]==WILD&&!(w>>r&1))h|=1<<r;b+=lines(h,-1);}}
#elif KIND==8
    t=lines(0,-1);int sc=count(SCAT);t+=scp(sc);if(sc>=3){nb++;int F=0;for(int n=0;n<SPINS;n++){draw(1);F+=count(EXTRA);if(F>NF)F=NF;for(int r=0;r<5;r++)for(int y=0;y<ROWS;y++){int q=g[r][y];if(q==EXTRA||(q<NPAY&&FR[q]<F))g[r][y]=TOP;}b+=lines(0,-1);}}
#elif KIND==9
    int sc=count(SCAT);myst();t=lines(0,-1)+scp(sc);if(sc>=3){nb++;int h[5][5]={{0}};for(int n=0;n<SPINS;n++){draw(1);for(int r=0;r<5;r++)for(int y=0;y<ROWS;y++){if(h[r][y])g[r][y]=EXTRA;else if(g[r][y]==EXTRA)h[r][y]=1;}myst();b+=lines(0,-1);}}
#elif KIND==10
    t=both();int sc=count(SCAT);t+=scp(sc);if(sc>=3){nb++;for(int n=0;n<SPINS;n++)for(int q=0;;q++){draw(1);double p=both();b+=p;if(p>0||q>=RMAX)break;}}
#elif KIND==12
    t=lines(0,-1);int sc=count(SCAT);t+=scp(sc);if(sc>=3){nb++;for(int n=0;n<SPINS;n++){draw(1);double mv[5][5];for(int r=0;r<5;r++)for(int y=0;y<ROWS;y++)mv[r][y]=g[r][y]==WILD?GV[wpick()]:0;double u=0;for(int l=0;l<NL;l++){int a=-1,q=0;double x=0;for(;q<5;q++){int z=g[q][L[l][q]];if(z==WILD){x+=mv[q][L[l][q]];continue;}if(a<0){if(z>=NPAY){a=-2;break;}a=z;}else if(z!=a)break;}if(a>=0&&q>=3)u+=PAY[a][q]*(x>0?x:1);}b+=u/NL;}}
#elif KIND==13
    t=lines(0,-1);int sc=count(SCAT);t+=scp(sc);if(sc>=3){nb++;int h[5][5]={{0}};for(int n=0;n<SPINS;n++){draw(1);int nx[5][5]={{0}};for(int r=0;r<5;r++){for(int y=0;y<ROWS;y++)if(h[r][y])g[r][y]=EXTRA;int top=g[r][0]==EXTRA;for(int y=0;y<ROWS;y++)if(top)g[r][y]=WILD;else if(g[r][y]==EXTRA){g[r][y]=WILD;nx[r][y-1]=1;}}memcpy(h,nx,sizeof h);b+=lines(0,-1);}}
#elif KIND==14
    t=ways();int sc=count(SCAT);t+=scp(sc);if(sc>=3){nb++;for(int n=0;n<SPINS;n++){draw(1);int z=2+wpick(),f=(int)(rnd()*(5-z+1));for(int y=0;y<ROWS;y++){double x=rnd()*TT;int a=0;while(a<NPAY-1&&x>=TW[a])x-=TW[a++];for(int r=f;r<f+z;r++)g[r][y]=a;}b+=ways();}}
#elif KIND==15
    int sc=count(SCAT),x=1;t=scp(sc)+tide(0,&x);if(sc>=3){nb++;x=1;for(int n=0;n<SPINS;n++){draw(1);b+=tide(1,&x);}}
#elif KIND==11
    t=lines(0,-1);int sc=count(SCAT);t+=scp(sc);if(sc>=3){nb++;for(int n=0;n<SPINS;n++){draw(1);int a=wpick();for(int r=1;r<4;r++)for(int y=0;y<ROWS;y++)g[r][y]=a;b+=lines(0,-1);}}
#else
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
      double x=rnd()*XT;int e=0;for(;x>=XW[e];e++)x-=XW[e];int left=SPINS,gd=0;while(left>0&&gd++<200){left--;draw(1);b+=lines(0,e);int q=count(SCAT);b+=scp(q);if(q>=3)left+=SPB[q>SCTOP?SCTOP:q];int rr=0;for(int r=0;r<5;r++){int f=0;for(int y=0;y<ROWS;y++)f|=g[r][y]==e;rr+=f;}if(rr>=3)b+=PAY[e][rr];}
#endif
    }
#endif
#endif
#endif
    t+=b;S+=t;S2+=t*t;SB+=b;if(t>0)hit++;if(t>mx)mx=t;}
  double m=S/N;printf("rtp %.5f se %.5f bonus %.4f every %.1f avg %.1f hit %.4f max %.0f sd %.2f\n",m,sqrt((S2/N-m*m)/N),SB/N,(double)N/nb,SB/nb,(double)hit/N,mx,sqrt(S2/N-m*m));}
