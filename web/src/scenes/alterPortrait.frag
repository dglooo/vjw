#version 300 es
// Alter Ego · VeeJay Wizard. All marks are anchored to the unposed skin.
precision highp float;
precision highp int;
in vec3 model,normal;
in float tone;
flat in float right;
uniform int uPart;
uniform float uTime,uSpark;
out vec4 color;
float bell(float x){return exp(-x*x);}
float random(vec2 p){
  vec3 a=fract(p.xyx*vec3(.1031,.103,.0973));
  a+=dot(a,a.yzx+33.33);
  return fract((a.x+a.y)*a.z);
}
float grains(vec2 q){
  vec2 i=floor(q);
  float h=random(i);
  vec2 v=fract(q)-.5+.48*(vec2(h,random(i+71.))-.5);
  float aa=min(1.,.45*length(fwidth(q)));
  float spot=1.-smoothstep(.105-.23*aa,.218+.35*aa,length(v));
  return mix(spot*(.23+3.9*h*h),.19,smoothstep(.45,1.,aa));
}
float hair(float q){
  float aa=fwidth(q);
  float ridge=1.-smoothstep(.0,.17+min(.23,aa*.32),abs(fract(q)-.5));
  return mix(ridge,.18,smoothstep(.25,.92,aa));
}
vec3 cornea(){
  // A dark limbus, iris fibres, upper-lid shadow and one reflected softbox.
  vec2 p=(model.xy-vec2(.0,-.178))/.472;
  float r=length(p), a=atan(p.y,p.x+.00001);
  float rays=.83+.18*sin(49.*a+9.*r)+.15*cos(83.*a-r*4.)+.11*sin(157.*a);
  float iris=bell((r-.65)/.26)*rays*smoothstep(.32,.44,r);
  float lid=1.-.82*smoothstep(-.16,.36,model.y+.156+.37*model.x*model.x);
  float corner=1.-.85*smoothstep(.49,.95,abs(model.x));
  vec3 white=vec3(.47,.413,.58)*corner*max(model.z,.0);
  vec3 glass=vec3(.023,.016,.044)+vec3(.335,.237,.56)*iris;
  glass=mix(vec3(.004,.003,.009),glass,smoothstep(.295,.38,r));
  glass=mix(glass,white,smoothstep(.92,1.11,r))*lid;
  glass+=vec3(2.1,1.95,2.5)*bell(length(p-vec2(-.235,.216))/.089);
  glass+=vec3(.25,.21,.49)*bell(length(p-vec2(.39,-.36))/.076);
  return glass*smoothstep(.06,.53,tone);
}
void main(){
  if(uPart==1){
    color=vec4(cornea(),1.);
    return;
  }
  if(uPart==2){
    float rim=(.046+1.18*model.x*model.y)*(1.-.91*model.z);
    color=vec4(mix(vec3(.82,.85,1.),vec3(.66,.45,1.),right)*rim,1.);
    return;
  }
  vec3 n=normalize(normal);
  float x=model.x,y=model.y,z=model.z;
  float face=smoothstep(.15,.68,z);
  float cheek=bell((x-.435)/.23)*bell((y+.345)/.155)*face;
  float eye=y+.137-.12*(x-.31);
  float socket=bell(eye/.129)*bell((x-.31)/.175)*face;
  float along=clamp((x-.111)/.49,0.,1.);
  float arch=y-.009-.046*sin(3.66*along)+.011*along;
  float brow=bell(arch/.081)*bell((x-.32)/.253)*face;
  float lipY=y+.8+.018*smoothstep(.07,.23,x);
  float lips=bell(lipY/.093)*(1.-smoothstep(.163,.271,x))*face;
  float nose=bell((y+.46)/.119)*bell(x/.18)*face;
  float edge=pow(1.-clamp(n.z,0.,1.),2.6);
  float hand=1.-2.*right;
  float key=max(dot(n,vec3(.58*hand,.72,.38)),0.);
  float gloss=pow(max(dot(n,vec3(.53*hand,.55,.64)),0.),12.);
  float rim=pow(max(dot(n,vec3(-.875*hand,.38,.29)),0.),8.);
  float fill=max(dot(n,vec3(.36,.34,.86)),0.);
  float light=.098+.55*key+.49*gloss+.57*rim+edge*(.79+.24*key)+right*(.055+.26*fill);
  light*=.12+.88*tone*tone;
  light*=(.4+.6*smoothstep(-1.42,-.89,y))*(.72+.28*face);
  light*=1.-.49*socket;
  light+=.18*cheek+.29*brow+.122*lips+.059*nose;
  float brows=bell(arch/(.042-.025*along))*smoothstep(.0,.14,along)*(1.-smoothstep(.72,1.,along))*face;
  float bow=bell((lipY-.072-.016*bell((x-.07)/.047))/.017);
  float glossLip=bell((lipY+.056)/.021)*bell((x-.067)/.087);
  light+=lips*(.46*bow+.67*glossLip);
  light*=1.-.67*lips*bell(lipY/.013);
  light*=1.-.62*brows;
  // Comb outward from the nose in long waves over the cheek and temple.
  float arc=.8*(.8-z)+x*x;
  float flow=y+.315*(z-.7)-.365*x*x;
  flow+=.075*socket-.031*brow-.063*cheek+.046*nose;
  flow+=.033*sin(6.*arc+3.1*y)+.014*sin(9.*y-7.*arc);
  float phase=8.7*arc+6.*y-.67*uTime;
  flow+=.007*sin(phase)+.003*sin(3.1*phase+.47*uTime);
  float jaw=bell((y+.916+.223*z)/.086)*bell((z-.249)/.436);
  vec3 rgb;
  if(right<.5){
    vec2 grid=vec2((x-.85*z+.034*sin(8.*y+3.*x))*83.,flow*79.);
    float glint=grains(grid)+.4*grains(grid*1.65+38.41);
    // Broken short silver pinpoints along the adult jaw and above the lip.
    float beard=smoothstep(-.085,.105,-y-.556-.31*smoothstep(-.026,.656,z));
    beard*=smoothstep(-.156,.12,z)*(1.-smoothstep(1.135,1.339,-y));
    beard=max(beard,bell((y+.652+.13*x)/.053)*face*(1.-smoothstep(.15,.296,x)));
    beard*=1.-lips;
    float whiskers=grains(vec2(117.*(x-.73*z+.165*y),56.*y+3.*x));
    glint=mix(glint,.42*glint+.43*whiskers,beard);
    float lid=bell((eye-.047)/.019)*socket;
    float creases=hair(17.*y+.62*x+.12*sin(15.*x+4.*y))*bell((y-.248)/.133)*face;
    light+=.32*jaw+.137*cheek+.21*lid;
    light*=1.-.25*creases;
    rgb=vec3(.82,.86,1.)*light*(.057+1.94*glint)*(1.+.41*uSpark);
  }else{
    float hollow=bell((y+.63)/.154)*bell((x-.514)/.147)*face;
    light=(light+.138*cheek+.177*jaw)*(1.-.32*hollow);
    float comb=flow+.017*sin(26.*flow+4.*arc+.31*uTime)+.003*sin(124.*flow-5.*arc);
    float fine=hair(128.*comb)+.54*hair(208.*comb+.48*sin(phase));
    float sheen=.35+.65*pow(.5+.5*sin(61.*comb+2.*sin(phase*.41)),2.);
    float weave=.159+.28*hair(47.*comb)+fine*(.42+1.31*sheen);
    // Fan the fibres upwards from the bridge. The brow line breaks the fan.
    float fan=x*(.97-.66*y)+.163*(z-.69)+.043*sin(5.*y+3.*x);
    fan+=.012*sin(17.*x-10.*y+.31*sin(phase))+.004*sin(49.*x+11.*y);
    float strand=hair(132.*fan)+.59*hair(191.*fan+.51*sin(phase));
    float sweep=.19+.21*hair(49.*fan)+strand*(.64+.72*sheen);
    float bridge=bell(x/.181)*bell((y+.29)/.38);
    float forehead=smoothstep(-.058,.15,y)*face;
    weave=mix(weave,sweep,.94*max(forehead,bridge));
    float nap=hair(172.*arch-11.*sin(8.*x)+.33*sin(42.*x+8.*y));
    weave=mix(weave,.377+.98*nap,brows);
    weave=mix(weave,.28+.54*hair(141.*x+.42*sin(36.*y))+.125*fine,lips);
    float ink=light*weave*(1.11+.39*uSpark);
    vec3 violet=mix(vec3(.47,.229,.87),vec3(.865,.716,1.13),smoothstep(.09,1.62,ink));
    rgb=ink*violet+vec3(.168,.126,.245)*(glossLip+.53*bow)*lips;
  }
  color=vec4(rgb,1.);
}
