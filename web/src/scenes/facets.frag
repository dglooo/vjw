#version 300 es
// ФАСЕТЫ · Original optics, VeeJay Wizard.
precision highp float;
uniform sampler2D uFace, uEyes, uRef;
uniform bool uLive;
uniform vec2 uRes;
uniform vec4 uCrop, uFronts, uOrigins;
uniform float uAspect, uMirror, uTime, uForce, uKick, uLow, uGlint, uMid, uFocus;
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
    float gain=clamp(.45/max(.01,ref.r),.83,1.8);
    float inside=smoothstep(0.,.06,min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y)));
    float video=smoothstep(.075,.93,gain*(raw+.61*(raw-soft)));
    return inside*mix(video,sqrt(video),.30)*min(1.,ref.r/max(ref.g,.001));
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
  // The face travels behind the wall. Optical power passes between two
  // fixed cells, so no cell changes identity as the gaze crosses the nose.
  float t=uTime, amount=uForce/(1.+.375*max(0.,uForce-1.)), k=amount*uKick;
  float focus=mix(1.,uFocus,min(1.,amount));
  float low=uLow*amount;
  float dolly=1.+.108*low+.123*k+amount*(.037*sin(t*1.9)-.045);
  // Keep more of the real face visible, especially at peak displacement.
  if (uLive) dolly=mix(1.,dolly,.61);
  float span=(uLive ? 4.12 : 5.77)*dolly;
  float pan=amount*(.17*sin(t*1.26)+.16*uMid*cos(t*2.32));
  vec2 faceCentre=vec2(6.+(uLive ? pan*.69 : pan-.61*focus),
                        1.92+.135*amount*sin(t*1.62)-.116*low-.093*k);
  vec2 left=p-faceCentre+vec2(.5*span,0.);
  vec2 right=p-faceCentre-vec2(.5*span,0.);
  vec2 field=vec2(.301,.364)/(1.+.083*low+.14*k);
  float ml=(.5-.5*focus)*gauss(left*field);
  float mr=(.5+.5*focus)*gauss(right*field);
  float macro=ml+mr;
  vec2 gradient=ml*left+mr*right;
  float power=min(.893,.755+.079*low+.112*k+amount*.032*sin(t*1.67));
  vec2 grid=p+vec2(0.,.118);
  grid+=ml*(vec2(3.5,1.5)-grid+left*(1.-power))
       +mr*(vec2(8.5,1.5)-grid+right*(1.-power));

  // A kick raises successive rows. A shallower trough trails each crest,
  // tilting the lenses back as it passes. The onset stays at its launch eye.
  float row=(p.y-1.82)*1.23;
  vec4 dx=p.x-uOrigins, radius=sqrt(dx*dx+row*row+.12);
  vec4 at=radius-uFronts;
  vec4 envelope=smoothstep(0.,.9,uFronts)*(1.-smoothstep(8.,12.,uFronts));
  vec4 wave=envelope*(exp(-.76*at*at)-.52*exp(-.59*(at+1.66)*(at+1.66)));
  float crestHeight=dot(wave,vec4(1.));
  vec2 tilt=vec2(dot(wave,dx/radius),row*dot(wave,1./radius));
  float swell=sin(1.53*p.y-3.71*t+.64*p.x);
  float freeGlass=amount*(1.-macro);
  grid-=freeGlass*(.42*tilt+(.105+.145*uMid)*vec2(swell,cos(.97*p.x-2.67*t)));
  vec2 cell=floor(grid);
  vec2 local=fract(grid)-.5;
  float seed=rand(cell);
  float pressure=clamp(.48+amount*(.20*swell+.84*crestHeight)+.34*k,.06,1.65);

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
  vec2 crown=local*(.23+.54*pressure)+sign(local)*shoulder*.27+.20*tilt*amount;
  crown.x+=flute*.036*shoulder.x;
  vec3 n=normalize(vec3(crown+edge*(2.25*lip),1.));
  vec2 refraction=refract(vec3(0.,0.,-1.),n,.661).xy;
  vec2 ray=p+refraction*(.162+.26*pressure+.42*macro)*(uLive ? .74 : 1.);
  ray+=local*(.01+.031*swell*amount)+.022*vec2(sin(seed*36.+t),cos(seed*39.-t))*amount;
  ray-=gradient*(.102+.071*low+.094*k)*(uLive ? .70 : 1.);
  ray-=tilt*freeGlass*(uLive ? .085 : .15);
  float axis=faceCentre.y-.09*macro;
  vec2 q=ray-vec2(faceCentre.x,axis);
  q.x+=(uLive ? .155 : .49)*focus*exp(-.33*q.x*q.x);
  q.y*=1.-(uLive ? .1 : .292)*exp(-.81*q.y*q.y);
  q/=vec2(span,(uLive ? 3.84 : 3.46)*dolly);
  float face=portrait(q);
  float shade=1.-smoothstep(uLive ? .54 : .61,.965,abs(uv.x-.5+(uLive ? 0. : .047)*focus)*1.95);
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
  float grazing=clamp(abs(uv.x-.5+.07*focus)*1.89+macro*.51,0.,1.);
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
  float caustic=(.16+.47*light+.69*prism)*(1.+uGlint*amount*seed*1.14);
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
