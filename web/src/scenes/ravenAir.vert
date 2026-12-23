uniform int uAir;
out vec2 vUv;
flat out vec4 vFlight;
flat out float vDepth;

void main(){
  uint i=uint(gl_InstanceID)*13u;
  float seed=hash(i+2u), t=hash(i+3u), span=hash(i+4u), layer=hash(i+5u);
  float side=t<.5 ? -1. : 1.;
  float life=fract(uWind*(.21+.35*seed)+hash(i+6u));
  float a=life*5.+span*17.;
  float dim=smoothstep(0.,.09,life)*(1.-smoothstep(.71,1.,life));
  vec2 uv=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;
  float len, angle, width, blur;
  vec3 p;
  if (uAir==0) {
    // Fine ash and embers drift through the entire venue width.
    vec2 extent=.59*uRes/scale();
    p=vec3((2.*span-1.)*extent.x,(1.-2.*life)*extent.y,layer*1450.-833.);
    p.x+=sin(a+life*3.)*84.+side*138.*life;
    float nearLens=pow(layer,9.);
    angle=-1.3+.54*cos(a)+.82*side;
    len=1.7+6.*seed*seed+12.*nearLens;
    width=.65+1.6*seed+4.*nearLens;
    blur=.11+nearLens*.8;
    dim*=(.28+.66*seed)*(.28+.72*smoothstep(84.,310.,length(p.xy)));
  } else {
    if (uAir==2) {
      life=(uSurge-.31*layer)*(.59+.39*t);
      dim=smoothstep(.0,.14,life)*(1.-smoothstep(.68,1.,life));
      life=clamp(life,0.,1.);
      a=life*6.+span*17.;
    }
    float x=126.+span*527.;
    vec3 origin=fly(flap(vec3(836.+side*x,536.-194.*span*span,-81.)));
    p=mix(origin,vec3(side*x,47.-135.*span,-55.),smoothstep(.03,.48,life));
    float arc=(94.+147.*layer)*sin(3.14*life);
    p.xy+=vec2(side*life*(59.+325.*seed),life*(215.-643.*hash(i+7u)));
    p.xy+=vec2(cos(a)*side,sin(a))*arc;
    p.z+=life*(1570.*layer-412.);
    float close=smoothstep(373.,1072.,p.z);
    angle=a*1.63+seed*40.+cos(a);
    len=(3.+39.*pow(seed,6.))*(1.+close*4.);
    width=len*(.048+.155*abs(sin(angle*.62)));
    blur=.07+.86*close;
    if (uAir==1) dim*=.38+.59*uOpen;
    dim*=smoothstep(87.,261.,length(p.xy));
  }
  vUv=uv;
  vFlight=vec4(dim,blur,seed,layer);
  vDepth=.6+p.z/2020.;
  p.xy+=turn(angle)*(uv*vec2(len,width)*1.42);
  gl_Position=project(p);
}
