// Procedural planet renderer. Orthographic ray/sphere intersections in world units.
#include <cstdlib>
#include <cmath>
#include <algorithm>
#include <cstdio>
using namespace std;
#ifndef RAW
extern "C" size_t WebPEncodeRGB(const unsigned char*, int, int, int, float,unsigned char**);
#endif
struct V{
 double r,g,b;
 V operator+(V v)const{return {r+v.r,g+v.g,b+v.b};}
 V operator*(double f)const{return {r*f,g*f,b*f};}
};
double sat(double x){return min(1.,max(x,0.));}
double fade(double v){return v*v*(3-2*v);}
double gate(double a,double b,double x){return fade(sat((x-a)/(b-a)));}
double mix(double a,double b,double v){return a+(b-a)*v;}
double hash2(int x, int y){
 unsigned u=unsigned(x)*0x125a49abU+unsigned(y)*0x94d049bbU;
 u=(u^(u>>15))*0x85ebca6bU;u=(u^(u>>13))*0xc2b2ae35U;u=u^(u>>16);
 return u*(1.0/4294967296.0);
}
double noise(double x,double y){
 int a=floor(x),b=floor(y);
 double k=fade(x-a),h=fade(y-b);
 return mix(mix(hash2(a,b),hash2(a+1,b),k),mix(hash2(a,b+1),hash2(a+1,b+1),k),h);
}
double fb(double x,double y,int N,double fall=.54){
 double s=0,a=.5,n=0;
 for(int i=0;i<N;++i){
  s+=a*noise(x,y);n+=a;a*=fall;
  double tx=1.72*x+1.127*y+107;
  y=-1.127*x+1.72*y+151.321;x=tx;
 }
 return s/n;
}
double gauss(double a){return exp(-a*a);}
V space(double x,double y){
 double u=x+.23*y, v=y-.15*x;
 double n=fb(4*x+32,y*5-10,6);
 double k=fb(5*u+7*n,6*v-1.4*n,9,.618);
 double l=fb(10*u+3*k,9*v+3*n,8,.67);
 double d=fb(14*x-3*n,12*y+1.4*k,6,.62);
 double band=gauss((y+.46*x-.598+.29*(n-.4))*6.4);
 double cloud=sat(1.18*(k-.29)+.5*(l-.5)+.6*(d-.5));
 double strength=(.13+band*1.9)*(.18+cloud*cloud*4.1);
 V c=V{1.9,5.2,12.5}+V{4,40,92}*(strength*.62)+V{8,42,64}*gauss((x-.78)*4)*gauss((y-.25)*5.5);
 c=c+V{102,14,155}*(pow(cloud,2.4)*1.7*band*gate(.69,.98,x))+V{4,104,111}*(pow(cloud,2.7)*1.5*band*gauss((x-.54)*6));
 for(int i=0;i<4;++i){
  double scale=i==0?9:i==1?24:i==2?68:165;
  double a=x*scale+1234*i,b=y*scale;
  int ix=floor(a),iy=floor(b);
  double p=hash2(ix-49,iy+321);
  if(p<.315)continue;
  double dx=(a-ix-.13-.74*hash2(ix,iy))*2250/scale;
  double dy=(b-iy-.13-.74*hash2(ix,iy+2))*2250/scale;
  double r=dx*dx+dy*dy,sz=(i==0?1.58:i==1?1.05:i==2?.69:.51)*(.48+.58*p);
  double intensity=exp(-r/(sz*sz))+.16*exp(-r/(sz*sz*15))+.027*exp(-r/(sz*sz*76));
  if(i==0)intensity+=.18*exp(-abs(dx*dy)*1.5-r/87);
  double amp=(i==0?372:i==1?253:i==2?186:119)*p*p;
  if(i>=2)amp*=.58+band*(.3+1.6*cloud);
  c=c+V{.69+.23*hash2(35+ix,iy),.82+.16*hash2(ix,iy+33),1}*(amp*intensity);
 }
 return c;
}
V shade(double x,double y){
 double dx=x-1.29,dy=y-2.148;
 double r=1.809;
 double sd=hypot(dx,dy)-r;
 double hot=.63+.42*gauss((x-.77)*4.2)+1.85*gauss((x-.604)*35);
 V c={0,0,0};
 if(sd>0){
  c=space(x,y);
  c=c+(V{1,44,98}*exp(-sd*18)+V{4,112,155}*exp(-sd*57)+V{67,111,127}*exp(-sd*227)+V{154,157,173}*exp(-sd*710))*hot;
 }else{
  double a=atan2(dx,-dy)*r*4.2,b=sqrt(-sd*(2*r+sd))*5;
  double q=fb(3*a,2*b,6);
  double g=fb(7*a+.75*q,4*b-.53*q,7,.625);
  double w=fb(a*21+g*4,b*15-4*q,6,.65);
  double s=fb(52*a+2*w,b*25+g*2,5,.64);
  double weather=.46*q+.34*g+.26*w+.16*(s-.5);
  double h=sat((weather-.48)*4.7);
  double land=fb(2*a+88,2*b+1.6*q,7,.58);
  double city=gate(.48,.64,land)*gate(.57,.81,fb(24*a+2,24*b,4,.7))*sat((noise(a*247,b*322)-.53)*3);
  c=V{4,10,21}+V{2,35,85}*exp(sd*10);
  c=c+V{152,171,186}*(h*(.68+.67*(s-.5))*exp(sd*15)*hot);
  c=c+V{250,172,91}*(city*2.3*(1-h)*gate(-.007,-.065,sd));
  c=c+(V{17,65,127}*exp(sd*61)+V{89,133,151}*exp(sd*252)+V{123,137,156}*exp(sd*853))*hot;
  c=c*(.38+.62*exp(sd*6));
 }
 double fall=.38+.62*gate(.20,.62,x);
 c=V{3,5,11}*(1.-fall)+c*fall;
 double d=hypot(x-.604,y-.474117);
 c=c+V{34,107,144}*(.33*gauss(d*18)+.66*gauss(d*32))+V{180,224,242}*(.8*gauss(d*100)+.58*gauss((y-.474117)*1453)*gauss((x-.604)*11));
 return c;
}
int main(int argc,char**argv){
 int W=atoi(argv[1]),H=W*2/3;
 auto rgb=new unsigned char[W*H*3];
 #pragma omp parallel for schedule(dynamic,4)
 for(int j=0;j<H;j++)for(int i=0;i<W;i++){
  V c=shade((i+.5)/W,(j+.5)/W);
  double grit=(hash2(i,j)-.5)*2;
  int k=(j*W+i)*3;
  for(double v: {c.r,c.g,c.b})rgb[k++]=min(255.,max(0.,v+grit+.5));
 }
 #ifdef RAW
 FILE *file=fopen(argv[2],"wb");fwrite(rgb,1,W*H*3,file);fclose(file);
 #else
 unsigned char* bytes=nullptr;
 size_t n=WebPEncodeRGB(rgb,W,H,W*3,91,&bytes);
 FILE *file=fopen(argv[2],"wb");fwrite(bytes,1,n,file);fclose(file);
 #endif
}
