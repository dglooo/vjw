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
  vec2 p=(model.xy-vec2(.0,.035))/.51;
  float r=length(p), a=atan(p.y,p.x+.00001);
  float rays=.83+.18*sin(49.*a+9.*r)+.15*cos(83.*a-r*4.)+.11*sin(157.*a);
  float iris=bell((r-.65)/.26)*rays*smoothstep(.32,.44,r);
  float shade=smoothstep(-.86,.22,model.y)*.25+.75;
  float lid=1.-.87*smoothstep(-.02,.42,model.y);
  vec3 white=vec3(.377,.32,.485)*(.16+.84*max(model.z,.0))*shade;
  vec3 glass=vec3(.021,.013,.038)+vec3(.23,.155,.44)*iris;
  glass=mix(vec3(.004,.003,.009),glass,smoothstep(.295,.38,r));
  glass=mix(glass,white,smoothstep(.92,1.11,r))*lid;
  glass+=vec3(2.1,1.95,2.5)*bell(length(p-vec2(-.24,.18))/.108);
  glass+=vec3(.25,.21,.49)*bell(length(p-vec2(.44,-.27))/.061);
  return glass*smoothstep(.06,.53,tone);
}
void main(){
  if(uPart==1){
    color=vec4(cornea(),1.);
    return;
  }
  if(uPart==2){
    float rim=(.034+.58*model.x*model.y)*(1.-.91*model.z);
    color=vec4(mix(vec3(.82,.85,1.),vec3(.66,.45,1.),right)*rim,1.);
    return;
  }
  vec3 n=normalize(normal);
  float x=model.x,y=model.y,z=model.z;
  float face=smoothstep(.15,.68,z);
  float cheek=bell((x-.435)/.23)*bell((y+.345)/.155)*face;
  float eye=y+.137-.12*(x-.31);
  float socket=bell(eye/.129)*bell((x-.31)/.175)*face;
  float brow=bell((eye-.164-.036*bell((x-.406)/.119))/.05)*bell((x-.315)/.216)*face;
  float lipY=y+.796-.036*pow(min(1.,x/.27),2.);
  float lips=bell(lipY/.102)*(1.-smoothstep(.17,.28,x))*face;
  float nose=bell((y+.46)/.119)*bell(x/.18)*face;
  float edge=pow(1.-clamp(n.z,0.,1.),2.6);
  float hand=1.-2.*right;
  float key=max(dot(n,vec3(.58*hand,.72,.38)),0.);
  float gloss=pow(max(dot(n,vec3(.53*hand,.55,.64)),0.),12.);
  float rim=pow(max(dot(n,vec3(-.875*hand,.38,.29)),0.),8.);
  float light=.096+.63*key+.64*gloss+.58*rim+edge*(.83+.24*key);
  light*=.12+.88*tone*tone;
  light*=(.4+.6*smoothstep(-1.42,-.89,y))*(.72+.28*face);
  light*=1.-.6*socket;
  light+=.17*cheek+.18*brow+.07*lips+.068*nose;
  // Comb outward from the nose in long waves over the cheek and temple.
  float arc=.8*(.8-z)+x*x;
  float flow=y+.315*(z-.7)-.365*x*x;
  flow+=.075*socket-.031*brow-.063*cheek+.046*nose;
  flow+=.033*sin(6.*arc+3.1*y)+.014*sin(9.*y-7.*arc);
  float phase=8.7*arc+6.*y-.67*uTime;
  flow+=.007*sin(phase)+.003*sin(3.1*phase+.47*uTime);
  vec3 rgb;
  if(right<.5){
    vec2 grid=vec2((x-.85*z+.034*sin(8.*y+3.*x))*83.,flow*79.);
    float glint=grains(grid)+.4*grains(grid*1.65+38.41);
    rgb=vec3(.82,.86,1.)*light*(.057+1.94*glint)*(1.+.41*uSpark);
  }else{
    float comb=flow+.017*sin(26.*flow+4.*arc+.31*uTime)+.003*sin(124.*flow-5.*arc);
    float fine=hair(128.*comb)+.54*hair(208.*comb+.48*sin(phase));
    float sheen=.35+.65*pow(.5+.5*sin(61.*comb+2.*sin(phase*.41)),2.);
    float weave=.159+.28*hair(47.*comb)+fine*(.42+1.31*sheen);
    weave=mix(weave,.28+.47*hair(141.*x+.42*sin(36.*y))+.2*fine,lips);
    float ink=light*weave*(1.24+.45*uSpark);
    vec3 violet=mix(vec3(.47,.229,.87),vec3(.865,.716,1.13),smoothstep(.09,1.62,ink));
    rgb=ink*violet;
  }
  color=vec4(rgb,1.);
}
