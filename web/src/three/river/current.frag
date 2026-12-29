precision highp float;
uniform sampler2D uNoise,uForest;
uniform vec4 uFlow,uBeat;
in vec3 vWhirl,vCollar;
in vec4 vWater;
out vec4 frag;

vec4 field(vec2 p) {
  vec2 f=fract(p);
  return textureLod(uNoise,(floor(p)+f*f*(3.-2.*f)+.5)/256.,0.);
}
void main() {
  float t=uFlow.x, s=vWater.x, w=vWater.y, across=vWater.z;
  float split=uBeat.y, busy=uBeat.w;
  float turn=vWhirl.z, r=length(vWhirl.xy);
  float angle=atan(vWhirl.y,vWhirl.x+.00001);
  float downstream=s+.432*t;
  vec2 uv=vec2(downstream,w+.037*sin(s*7.+t*2.76));
  // Accelerate past the flanks of a trunk, then curve back into the slipstream.
  uv+=turn*vec2(.127*vWhirl.y,.17*vWhirl.x);
  vec4 swell=field(vec2(2.42,3.9)*uv+vec2(.17*t,.09*t));
  uv.y+=.067*sin(3.7*s+1.53*t+2.*w)+.093*(swell.b-.5);
  uv.x+=.094*swell.r;
  vec4 curl=field(vec2(4.8,11.)*uv+.64*swell.ab-vec2(.28*t,.07*t));
  vec2 p=uv*vec2(9.7,31.)+1.07*curl.rg;
  vec4 rill=field(p);
  vec4 ripple=field(p*2.56+1.32*rill.br+vec2(.45*t,.17*t));
  vec4 grain=field(p*6.9+1.68*ripple.ra);
  vec2 slope=.24*swell.rg+.32*curl.ba+.26*rill.ar+.13*ripple.gb+.05*grain.rb-.5;
  float fall=smoothstep(6.31,9.1,s);
  float roll=across+.097*(curl.b-.5)+.059*(rill.r-.5);
  float crest=exp2(-39.*roll*roll);
  float bow=vWater.w*(.32+.87*curl.g);
  float bank=w+.141*(rill.a-.5)+.11*(curl.r-.5);
  float top=smoothstep(.64,1.,-bank);
  float toe=smoothstep(.69,1.,bank);
  float rim=top+toe;
  float ice=abs(r-1.29+.121*sin(angle*2.-1.71*t)+.095*(ripple.b-.5));
  float collar=turn*(exp2(-16.*ice)+.71*exp2(-22.*abs(ice-.341)));
  float wake=turn*(.5+.5*sin(angle*2.-21.*r+4.*t+1.67*curl.r));
  slope+=.11*turn*vWhirl.yx*vec2(.83,-.7)*wake;
  slope.y+=.092*crest+.096*top-.04*toe+.092*bow;
  // Refraction and the glancing sky reflection use the same live forest.
  vec2 screen=gl_FragCoord.xy/vec2(textureSize(uForest,0));
  vec2 bend=vec2(.16,.26)*slope+.007*(ripple.gb-.5);
  vec3 glass=texture(uForest,screen+bend).rgb;
  vec3 shine=texture(uForest,vec2(screen.x,.87)+vec2(.33,.64)*slope).rgb;
  vec3 base=vec3(.004,.034,.121);
  float film=clamp(.92-.98*abs(slope.y)-.28*rim,.19,.92);
  vec3 water=mix(base,glass*vec3(.27,.5,.68),film);
  float glaze=smoothstep(.025,.229,slope.x+.64*slope.y);
  float light=smoothstep(.083,.331,slope.y+.38*slope.x);
  water+=vec3(.004,.149,.386)*glaze+shine*(.17+.58*light);
  float ghost=exp2(-62.*abs(slope.y+.043*(ripple.r-.5)-.159));
  water+=vec3(.041,.227,.54)*ghost*(.37+.56*glaze);
  // Narrow silver filaments break apart at the lips where bubbles entrain air.
  float shear=top*(.31+.61*curl.b)+toe*(.26+.48*curl.a);
  float surf=shear+crest*(.41+.29*split+.38*rill.b)
    +.37*collar+.217*wake+.64*fall*rim+.62*bow;
  float frost=.36*ripple.r+.36*grain.b+.28*rill.b;
  float lace=smoothstep(.831,1.283,.66*surf+frost);
  float line=exp2(-36.*abs(roll-.064))+exp2(-62.*abs(roll+.113));
  float streak=exp2(-41.*abs(.79*rill.a+.21*ripple.r-.53));
  float trace=abs(.62*rill.g+.23*ripple.b+.15*curl.g-.692);
  float glint=exp2(-68.*trace);
  float powder=field(p*vec2(5.77,1.37)+1.48*grain.gb).r;
  float azimuth=atan(vCollar.y,vCollar.x+.0001);
  float radius=length(vCollar.xy)+.123*(ripple.g-.5)+.049*sin(4.*azimuth+2.19*t);
  float arc=radius-.156*sin(azimuth-1.63*t);
  float swirl=exp2(-14.*abs(arc-1.41))+.72*exp2(-18.*abs(arc-1.79));
  swirl*=vCollar.z*smoothstep(.13,.69,frost+.16*sin(2.*azimuth-t));
  float filament=exp2(-61.*abs(roll+.035+.052*sin(18.*s+2.12*t)+.063*(powder-.5)));
  float glancing=exp2(-57.*abs(.69*rill.b+.31*ripple.r-.615));
  float white=.08*light+.54*light*light*(.17+.96*surf);
  white+=(.54*line+.69*collar)*(.21+.84*frost);
  white+=.61*streak*(.049+surf)+lace*(.22+.76*grain.g);
  white+=glint*(.082+.52*light+.31*fall+.172*busy);
  white+=powder*powder*(.23*bow+.26*crest+.34*fall*rim);
  white+=(.57*filament+.76*swirl+.41*glancing*surf)*(.41+.73*powder);
  water+=vec3(.064,.244,.47)*swirl;
  water+=vec3(.047,.226,.432)*fall*(.39+.62*glaze+.28*streak);
  water+=vec3(.067,.273,.572)*surf*(.32+.64*glaze+.17*frost);
  water+=vec3(.81,.926,1.)*white;
  float haze=smoothstep(12.,12.98,s);
  float mist=min(1.,.11*fall+.89*haze);
  vec3 back=texture(uForest,screen).rgb;
  float fill=1.-smoothstep(.889,1.09,abs(bank)+.138*(grain.g-.5)-.21*lace);
  frag=vec4(mix(back,water,fill*(1.-mist)),1.);
}
