#version 300 es
precision highp float;
uniform vec2 uRes;
uniform float uTime, uTravel, uReveal, uBass, uHats, uRecoil, uDelay, uFlare;
uniform sampler2D uNoise, uAtlas, uCamera, uMask, uPast;
uniform vec4 uFit, uThen;
uniform bool uReady, uLive;
out vec4 color;

const vec2 SHEET = vec2(1774.,887.);
const vec3 INK = vec3(.032,.029,.042);
float px, grain, leap, burst, heel;
float sat(float x) { return clamp(x,0.,1.); }
float sq(float x) { return x*x; }
mat2 turn(float a) { float c=cos(a),s=sin(a); return mat2(c,s,-s,c); }
vec2 inkNoise(vec2 p) { return textureLod(uNoise,(p+.5)/256.,0.).rg*2.-1.; }
float edge(float d) { return 1.-smoothstep(-.67*px,.67*px,d); }

// Static paper fibres, engraved dot screen and a dry, tapering ground stroke.
vec3 printField(vec2 p) {
  vec2 vellum = inkNoise(p*41.)*.48 + inkNoise(p*128.)*.32 + inkNoise(p*292.)*.20;
  vec3 paper = vec3(.968,.921,.845) + .024*vellum.r + .014*grain;
  float r = length(p-vec2(1.065,.591))-.545;
  vec2 grid = turn(.73)*p*149.;
  float dots = smoothstep(.29,.49,length(fract(grid)-.5)) * (1.-smoothstep(.003,.006,px));
  vec3 blue = vec3(.012,.112,.896) + vec3(.008,.028,.052)*(grain+vellum.g)
            - vec3(.012,.038,.15)*dots;
  vec3 c = mix(paper,blue,edge(r+.0012*vellum.r+.00065*grain));
  if (p.y<.094 && p.y>.026) {
    float x = sat((p.x-.022)/1.59);
    float y = p.y-.051-.011*sin(3.03*x)-.0015*vellum.g;
    float width = .0105*sqrt(max(0.,sin(3.141593*x)));
    float bristle = inkNoise(vec2(9.*p.x,y*596.)).r;
    float drag = width*(1.+.56*bristle+.21*grain);
    float line = max(edge(abs(y)-drag),edge(abs(y+.0064)-drag*.51));
    c = mix(c,INK+.023*grain,line*smoothstep(0.,.005,width));
  }
  return c;
}

// A bundle of bristles along one trajectory. The long grooves travel with
// the wet pigment, leaving the grain of the page fixed underneath.
float brush(vec2 p,float axis,float radius,float seed) {
  float y = p.y-axis;
  if(abs(y)>radius*1.88+.014) return 0.;
  float along = p.x + uTravel*.21;
  float d = y/max(.012,radius);
  vec2 broad = inkNoise(vec2(4.6*along,seed+3.5*d));
  float mid = inkNoise(vec2(8.*along,seed+14.*d)).r;
  float dry = inkNoise(vec2(19.*along,seed+248.*y)).g;
  float cut = .25*broad.r + .23*mid + .31*dry + .12*grain;
  return edge(abs(y)-radius*(.9+cut)+.001*grain);
}

float plume(vec2 p) {
  float t = (p.x-heel+.068)/(.995-heel+.068+.11*leap);
  if (t<=0. || t>=1.) return 0.;
  float bell = sin(3.141593*t);
  float clock = 2.4*uTravel-6.*t;
  float lift = .721*t*sqrt(t);
  float wind = .022*sin(clock)+.017*sin(1.77*clock)+.021*uRecoil;
  float axis = .052+lift+bell*t*(wind+.09*burst+.066*leap);
  float width = min(.81*lift,.31*bell*bell)+.004;
  float rip = .67*leap*(1.-smoothstep(.43,.87,t));
  float ink = brush(p,axis,width*(1.-rip+.38*burst),12.);
  float tail = leap*bell;
  float split = tail*(.112+.048*sin(clock)+.04*uHats)*t;
  ink = max(ink,brush(p,axis+split-.043*bell,width*(.26+.14*burst),31.));
  ink = max(ink,brush(p,axis-.087*bell-split,width*(.18+.23*burst),83.));
  if(leap>0. && t>.18) {
    float start = smoothstep(.18,.64,t);
    float upper = .73+.082*sin(8.*t+uTravel)+.06*t;
    float width2 = start*bell*(.021+.047*t);
    ink = max(ink,brush(p,upper,width2*leap,59.));
  }
  return ink*smoothstep(0.,.07,t)*(1.-smoothstep(.93,1.,t));
}

bool outside(vec2 uv) {
  return any(lessThan(uv, vec2(0.))) || any(greaterThan(uv, vec2(1.)));
}

vec4 dancer(vec2 q) {
  vec2 at = vec2(174.,805.)+713.*q*vec2(1.,-1.);
  if(!uReady || at.x<0. || at.x>426. || at.y<0. || at.y>887.) return vec4(0.);
  return textureLod(uAtlas,at/SHEET,max(0.,log2(px*1140.*float(textureSize(uAtlas,0).x)/SHEET.x)));
}

float sway(float time) {
  return .031*sin(1.81*time)+.017*sin(3.14*time)+.047*uBass+.016*uRecoil;
}

// The delayed matte is projected on the upright paper above the horizontal
// brush. Keep its fingers free of the stroke and let the ink eat the low edge.
float projection(vec2 p) {
  if(uReveal>.73 || p.y<.096) return 0.;
  vec2 b = p-vec2(.887+.051*uBass,.052);
  b = turn(-sway(uTime-uDelay)-.13*burst)*b;
  vec2 q = vec2(b.x/1.52,b.y/1.245+.284);
  float silhouette;
  if(uLive) {
    vec2 uv = q*uThen.xy+uThen.zw;
    if(outside(uv)) return 0.;
    silhouette = smoothstep(.38,.6,textureLod(uPast,uv,0.).r);
    silhouette *= 1.-smoothstep(.36,.47,abs(q.x));
  } else silhouette = dancer(q).a;
  float drag = p.y-.31+.16*smoothstep(.965,1.112,p.x);
  vec2 fiber = inkNoise(vec2(p.x*7.+uTravel*1.5,94.*(p.y-.67*p.x)));
  float fade = smoothstep(-.027,.055,drag+.038*fiber.x);
  float cut = p.x+.34*p.y+.085*fiber.y-.16*grain*burst;
  return silhouette*fade*smoothstep(2.8*uReveal-.035,2.8*uReveal+.035,cut);
}

// A solid portrait hinged at the ankle. A video source contributes only
// inside the current matte and in the same dark tonal range as the print.
vec4 performer(vec2 p) {
  vec2 q = turn(-.158*leap-sway(uTime))*(p-vec2(heel,.052))/.609;
  if(abs(q.x)>.54 || q.y<-.01 || q.y>1.16) return vec4(0.);
  if(!uLive) return dancer(q);
  vec2 uv = q*uFit.xy+uFit.zw;
  if(outside(uv)) return vec4(0.);
  float m = smoothstep(.36,.6,textureLod(uMask,uv,0.).r);
  float l = dot(textureLod(uCamera,uv,0.).rgb,vec3(.299,.587,.114));
  m *= 1.-smoothstep(.403,.502,abs(q.x)+.023*grain);
  return vec4(INK+.28*sq(l)+.031*l,m);
}

// Articulated relief. The shoulder is the common hinge of two rigid masses.
// The near leg reaches the camera last, with a shorter focal distance.
float foreleg(vec2 a) {
  float x = a.x-1224.;
  float top = x<0. ? 226.+.009*x*x : max(226.,224.+.87*(x-17.));
  return smoothstep(1100.,1141.,a.x)*smoothstep(top-12.,top+7.,a.y);
}
vec4 fur(vec2 a,float lod) {
  if(a.x<427. || a.x>SHEET.x || a.y<0. || a.y>SHEET.y) return vec4(0.);
  vec4 c = textureLod(uAtlas,a/SHEET,lod);
  c.a *= 1.-smoothstep(1761.,1774.,a.x+2.*grain);
  return c;
}

vec4 panther(vec2 p) {
  if(!uReady || uReveal<.115) return vec4(0.);
  float fly = smoothstep(.105,.94,uReveal);
  float reach = smoothstep(.38,1.,uReveal);
  float breath = sin(2.18*uTravel);
  float drive = .017*uRecoil+.035*uBass+.017*breath;
  vec2 shoulder = mix(vec2(.68,.39),vec2(1.103,.632),fly);
  shoulder += vec2(.37*drive,.115*sin(fly*3.141593)+.011*breath+.012*uRecoil);
  float depth = 1. + 1.26*(1.-fly) - drive;
  float angle = .087+.22*(1.-fly)+.024*sin(1.43*uTravel);
  vec2 local = turn(-angle)*(p-shoulder) * (depth/.001245);
  vec2 pivot = vec2(1242.,340.);
  float lod = max(0.,log2(float(textureSize(uAtlas,0).x)*px*depth/2.21));
  vec2 a = pivot+local*vec2(1.,-1.);
  vec4 body = fur(a,lod);
  float arm = foreleg(a);
  // A black shoulder undercut keeps the hinge closed during the thrust.
  body.rgb = mix(body.rgb,INK,arm);
  body.a *= 1.-arm*smoothstep(1250.,1355.,a.x);
  float swing = .51*(1.-reach)+.056*sin(2.18*uTravel+.5)+.034*uRecoil;
  vec2 b = pivot+(turn(-swing)*local)*vec2(1.,-1.)*(1.39-.39*reach-drive);
  vec4 paw = fur(b,lod);
  paw.a *= foreleg(b);
  body.rgb = mix(body.rgb,paw.rgb,paw.a);
  body.a = max(body.a,paw.a);

  // A moving dry edge clears the head and paws in sequence. It deposits
  // black pigment first, then reveals the engraved fur behind the edge.
  float sweep = p.x+.35*p.y;
  float grooved = inkNoise(vec2(13.*p.x+uTravel,97.*(p.y-.52*p.x))).r;
  float front = 2.44*uReveal+.22+.11*grooved+.047*grain;
  body.a *= smoothstep(sweep-.019,sweep+.021,front);
  float light = smoothstep(sweep,sweep+.47,front);
  body.rgb = mix(INK,body.rgb,light);
  body.rgb *= vec3(1.,.979,.943)*(1.+.26*uFlare);
  return body;
}

void main() {
  px = 1./min(uRes.y,uRes.x*9./16.);
  vec2 p = (gl_FragCoord.xy-.5*uRes)*px + vec2(.888889,.5);
  grain = inkNoise(gl_FragCoord.xy-.5).r;
  leap = smoothstep(.03,.9,uReveal);
  burst = 4.*leap*(1.-leap);
  heel = .266-.071*leap;
  vec3 c = printField(p);
  float black = max(plume(p),projection(p));
  vec3 wet = INK + vec3(.002,.003,.022) + .019*grain;
  c = mix(c,wet,black);
  vec4 animal = panther(p);
  c = mix(c,animal.rgb+.013*grain,animal.a);
  vec4 person = performer(p);
  c = mix(c,person.rgb+.012*grain,person.a);
  color = vec4(max(vec3(0.),c),1.);
}
