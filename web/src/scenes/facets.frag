#version 300 es
// ФАСЕТЫ · Original optics, VeeJay Wizard.
precision highp float;
uniform sampler2D uFace, uEyes, uRef;
uniform bool uLive;
uniform vec2 uRes;
uniform vec4 uCrop;
uniform float uAspect, uMirror, uTime, uForce, uKick, uLow, uGlint;
out vec4 pixel;

float gauss(vec2 d) { return exp(-dot(d,d)); }
float peak(float x) { return 1./(1.+x*x); }
float rand(vec2 p) {
  vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float luminance(vec2 uv) {
  return dot(textureLod(uFace,uv,0.).rgb,vec3(.26,.63,.11));
}

// Coordinates in inter-pupil distances. Treat the eye axis as the camera's
// horizontal, so that both pupils meet the beam even with a tilted head.
float portrait(vec2 q) {
  if (uLive) {
    vec2 x=uCrop.zw;
    vec2 uv=uCrop.xy+x*q.x*uMirror+vec2(-x.y/uAspect,x.x*uAspect)*q.y;
    vec2 d=1.6/vec2(textureSize(uFace,0));
    float raw=luminance(uv);
    float soft=.25*(luminance(uv-d)+luminance(uv+d)+luminance(uv+vec2(d.x,-d.y))+luminance(uv+vec2(-d.x,d.y)));
    vec2 ref=texelFetch(uRef,ivec2(0),0).rg;
    float gain=clamp(.42/max(.01,ref.r),.78,1.8);
    float inside=smoothstep(0.,.06,min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y)));
    return inside*smoothstep(.115,.895,gain*(raw+.8*(raw-soft)))*min(1.,ref.r/max(ref.g,.001));
  }
  // A single portrait. Resolve the corneas and fine pores from the matching
  // macro study instead of enlarging the eyes of the small frontal print.
  vec2 uv=(vec2(458.,312.)+267.*q)/vec2(1774.,887.);
  float skin=luminance(uv);
  vec2 eye=(vec2(980.,379.)+1054.*q)/vec2(1944.,809.);
  float iris=textureLod(uEyes,eye,0.).r;
  vec2 r=vec2(abs(q.x)-.5,q.y);
  float gaze=1.-smoothstep(.64,1.,length(r/vec2(.485,.345)));
  float detail=skin-textureLod(uFace,uv,1.85).r;
  skin=pow(max(0.,skin+.45*detail),2.08);
  vec2 pores=vec2(.5,.820)+vec2(.445,.155)*vec2(sin(q.x*2.04),sin(q.y*5.9));
  float textureDetail=textureLod(uEyes,pores,0.).r-textureLod(uEyes,pores,2.5).r;
  skin=max(0.,skin+textureDetail*1.46*sqrt(skin));
  float grain=rand(floor(vec2(uv.x*3980.,uv.y*1980.)))-.5;
  skin+=grain*.19*sqrt(skin);
  return mix(skin,pow(iris,1.85),gaze);
}

void main() {
  vec2 uv=gl_FragCoord.xy/uRes;
  uv.y=1.-uv.y;
  vec2 p=uv*vec2(12.,7.);
  float px=7./uRes.y;
  float t=uTime, k=uKick*uForce;
  vec2 centre=vec2(8.47,1.75)+uForce*vec2(.22*sin(.85*t)+.32*uLow,.086*cos(t)-.11*uLow);
  vec2 delta=p-centre;
  float radius=length(delta);
  float macro=gauss(delta*vec2(.293,.349));
  float wave=sin(2.15*radius-3.6*t);
  vec2 lattice=p+vec2(0.,.118);
  vec2 grid=lattice+macro*(vec2(8.5,1.5)-centre-vec2(0.,.118)-delta*(.810+.052*k+.027*sin(t*1.67)));
  grid+=uForce*(1.-macro)*(.090+.105*uKick)*wave*delta/(radius+.8);
  grid+=uForce*(1.-macro)*.039*vec2(sin(p.y*2.+1.6*t),cos(p.x*1.13-1.77*t));
  vec2 cell=floor(grid);
  vec2 local=fract(grid)-.5;
  float seed=rand(cell);
  float swell=sin(2.04*length(cell-vec2(8.,1.))-3.6*t+seed*.55);
  float pressure=.51+uForce*(.18*swell+.20*uKick);

  // A rounded rectangular meniscus. Convert optical depth and the bevel
  // normal back to screen space after the grid has bent around the eye.
  vec2 a=abs(local)-.390;
  float rim=.11-length(max(a,0.))-min(max(a.x,a.y),0.);
  vec2 side=sign(local)*(max(a,0.)+step(a.yx,a)*.0001);
  side/=max(.0001,length(side));
  vec2 slope=vec2(dot(side,dFdx(grid)),-dot(side,dFdy(grid)))/px;
  float depth=rim/max(.35,length(slope));
  vec2 edge=slope/max(.001,length(slope));
  float lip=exp(-30.*max(0.,depth-.007));
  vec2 shoulder=exp(-14.*(.5-abs(local)));
  float flute=sin(112.*local.x+1.3*sin(51.*local.x)+seed*8.);
  vec2 crown=local*(.28+.41*pressure)+sign(local)*shoulder*.27;
  crown.x+=flute*.036*shoulder.x;
  vec3 n=normalize(vec3(crown+edge*(2.25*lip),1.));
  vec2 refraction=refract(vec3(0.,0.,-1.),n,.661).xy;
  vec2 ray=p+refraction*(.185+.182*pressure+.42*macro);
  ray+=local*(.01+.024*swell)+.019*vec2(sin(seed*36.+t),cos(seed*39.-t))*uForce;
  ray-=delta*macro*(.115+.047*k);
  float axis=1.87-.15*macro;
  vec2 q=ray-vec2(5.55,axis);
  q.x+=.58*exp(-.35*q.x*q.x);
  q.y*=1.-.306*exp(-.81*q.y*q.y);
  q/=vec2(5.88,3.46);
  float face=portrait(q);
  float shade=1.-smoothstep(.61,.965,abs(uv.x-.455)*1.95);
  face*=shade*(1.-.24*dot(n.xy,n.xy));

  // Studio strip reflections in the front and back surfaces. The dark
  // gasket, rear caustic and front glints follow separate optical depths.
  vec3 reflected=reflect(vec3(0.,0.,-1.),n);
  vec2 r=reflected.xy;
  float strip=peak((abs(r.x+.105*r.y+.07*sin(t+seed*3.))-.727)*28.);
  strip+=.8*peak((r.y+.61+.17*r.x+.08*sin(t*.84))*31.);
  float spec=pow(max(0.,dot(reflected,normalize(vec3(-.52,-.55,.65)))),74.);
  float light=.41+.31*sin(p.x*1.58+p.y*2.19+seed*2.+t*.72)+.14*seed;
  float corner=smoothstep(.37,.475,min(abs(local.x),abs(local.y)));
  float grazing=clamp(abs(uv.x-.43)*1.89+macro*.51,0.,1.);
  float flare=peak((local.y-.315*sin(p.x*.81+t*.5))*4.);
  float crest=exp(-19.*max(0.,rim));
  vec2 bands=(.5-abs(local))*vec2(88.,60.);
  bands+=.27*sin(1.4*bands)+.74*local.yx*local.yx+seed;
  vec2 ribbons=1./(1.+pow(abs(sin(bands)),vec2(2.))*13.);
  float ribs=dot(ribbons,exp(-5.*(.5-abs(local)))*vec2(1.18,.32));
  float bevel=peak((depth-.029)/max(.006,.65*px));
  float folded=peak((depth-.047)/max(.0038,.48*px));
  float wall=peak((depth-.062)*24.);
  float trim=peak((depth-.012)/max(.004,.56*px));
  float shine=.64*bevel+.33*folded+.17*trim+.30*corner;
  float prism=strip*.65+spec*.88+corner*(.27+.6*light);
  float caustic=(.16+.47*light+.69*prism)*(1.+uGlint*seed*.66);
  float silver=face*(1.-.5*crest);
  silver+=grazing*(.18+.44*flare)*ribs*(.12+.88*grazing);
  silver+=(.12+.72*wall+.25*corner)*prism*light;
  silver*=smoothstep(.015,.045,depth);
  silver+=shine*caustic*smoothstep(.002,.020,depth);
  silver+=trim*light*.27;
  vec3 color=vec3(silver)*vec3(.983,.985,1.);
  color+=.072*wall*caustic*(1.+cos(depth*109.+vec3(0.,1.62,2.54)));

  // The coherent core passes through the lens while the far edge catches
  // a deflected copy and traps the red light in the polished sidewalls.
  float beam=p.y-axis+.012*sin(p.x*.91+t)-.032*refraction.y;
  float line=abs(beam);
  float hit=exp(-line*8.);
  float beamCore=1.-smoothstep(.004,.008+px,line);
  float hot=peak(line/.022);
  float bounce=exp(-line*.73)*(.11+.77*light);
  float skip=peak((beam-.16*refraction.y)/.027);
  float red=beamCore+hot+.47*hit+lip*(.45*skip+1.4*hit)+shine*.51*bounce;
  red+=(trim+.34*lip+.62*corner)*(1.13*bounce+.075+1.36*hit);
  color.gb*=1.-.93*clamp(hot+hit+lip*bounce*.91,0.,1.);
  color+=red*vec3(1.,.004,.001)+vec3(1.,.76,.63)*(beamCore*.90+hit*shine*.91);
  pixel=vec4(color,1.);
}
