precision highp float;
uniform vec3 cameraPosition;
uniform float uPart;
centroid in vec3 P, N;
centroid in vec2 local;
out vec4 color;

float sq(float x){return x*x;}
float hash(vec2 p){
  vec3 a=fract(p.xyx*vec3(.1031,.11369,.13787));
  a+=dot(a,a.yzx+19.19);
  return fract((a.x+a.y)*a.z);
}
float noise(vec2 p){
  vec2 i=floor(p), u=fract(p);
  u=u*u*(3.-2.*u);
  return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);
}

float carbon(vec2 p, vec3 n, vec3 eye){
  p = mat2(.84,.54,-.54,.84)*p*114.;
  p+=.39*vec2(noise(p*.28),noise(p*.31+6.));
  vec2 cell=floor(p), f=fract(p);
  bool warp=mod(cell.x-cell.y,4.)<2.;
  float u=warp?f.x:f.y;
  float v=.5*(warp?f.y+mod(cell.y-cell.x+1.,4.):f.x+mod(cell.x-cell.y-2.,4.));
  vec3 t=warp?vec3(.84,0.,-.54):vec3(.54,0.,.84);
  vec3 b=normalize(cross(n,t));
  vec3 m=normalize(n+(u-.5)*.92*t+.52*(v-.5)*b);
  vec3 l=reflect(-eye,m);
  float gloss=exp2(-12.*sq(abs(l.x)-.72)-9.*sq(l.z+.54))+.83*exp2(-31.*sq(l.x+.23)-11.*sq(l.z+.81));
  float thread=.36+.73*hash(cell)+.107*cos(25.133*u);
  float wrap=pow(max(.001,sin(3.14159*u)*sin(3.14159*v)),.42);
  return .017+wrap*thread*((warp?.078:.049)+1.13*gloss);
}
void main(){
  vec3 n=normalize(N), eye=normalize(cameraPosition-P);
  vec3 l=reflect(-eye,n);
  float r=length(P.xz);
  vec2 dir=P.xz/max(.001,r);
  float side=.29+.71*sq(dir.x);
  vec3 hot=vec3(1.,.277,.022);
  float edge=exp2(-105.*abs(r-.899))+exp2(-97.*abs(r-.734));
  vec3 c;
  if(uPart<.5){
    float spec=exp2(-11.*sq(l.x+.006)-18.*sq(l.y-.24))*max(0.,-l.z);
    float rim=pow(1.-clamp(dot(n,eye),0.,1.),4.);
    c=vec3(.022+.021*n.y+.13*rim)+vec3(.86,.87,.92)*spec;
    if(r>.248) c=vec3(.036+.134*max(0.,dot(n,eye)));
  } else if(uPart<1.5){
    float ao=smoothstep(.25,.304,r)*(1.-.98*smoothstep(.62,.732,r));
    ao*=.46+.54*pow(abs(dir.x),3.)+.31*max(0.,dir.y);
    c=vec3(.96,.965,1.)*(carbon(local,n,eye)*ao)+hot*edge*.21*smoothstep(-.21,.54,dir.y);
  } else if(uPart<2.5){
    float grit=.63+.69*noise(P.xz*873.+P.y*720.);
    float spec=exp2(-7.*sq(l.x+.58)-5.*sq(l.z+.61))+.7*exp2(-11.*sq(l.x-.78)-6.*sq(l.z-.24));
    float wrinkle=sin(53.*atan(dir.y,dir.x)+1.6*sin(dir.x*18.));
    float relief=1.-.74*pow(max(wrinkle,0.),24.)*smoothstep(.12,.5,dir.y);
    float rubber=(.034+.072*max(n.y,0.)+.21*spec)*grit*relief;
    c=vec3(rubber)*smoothstep(-.016,.033,P.y)+hot*(edge+.43*exp2(-131.*abs(r-.844)))*(.29+.33*grit)*smoothstep(-.39,.23,dir.y);
  } else if(uPart<3.5){
    float lamp=exp2(-160.*abs(r-.895))+.38*exp2(-185.*abs(r-.846))+exp2(-152.*abs(r-.743));
    c=hot*(.12+lamp*2.22)*mix(.013,1.,smoothstep(-.52,.52,dir.y));
  } else if(uPart<4.5){
    float brush=.66+.55*noise(vec2(r*795.,atan(dir.x,dir.y)*57.));
    float stripes=pow(.5+.5*sin(7.*atan(dir.y,dir.x)+.44),3.);
    float shine=.079+.41*stripes+.094*side;
    float rim=exp2(-340.*sq(n.y-.77));
    c=vec3((shine*brush*max(.08,n.y)+rim*(.34+.65*stripes)))*smoothstep(-.11,-.006,P.y);
    c+=hot*(edge*.24+.51*exp2(-600.*abs(P.y+.077)));
  } else {
    float d=length(local);
    float torx=d-.018-.0013*cos(6.*atan(local.y,local.x));
    float spec=exp2(-32.*sq(l.x+.76))+.97*exp2(-68.*sq(l.x-.24)-6.*sq(l.z+.64));
    c=vec3(.059+.89*spec)*smoothstep(.002,.009,P.y);
    c+=.33*exp2(-sq((d-.040)*1110.));
    c=mix(vec3(.012),c,smoothstep(-.0003,.0003,torx));
    c+=.48*exp2(-sq(torx*1350.));
  }
  color=vec4(c,.78*P.z+.63*P.y);
}
