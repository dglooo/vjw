#version 300 es
// МЕМБРАНА · РОЗОВАЯ · original VeeJay Wizard elastic film. Rest coordinates in a 1672 × 940 sheet.
precision highp float;
uniform vec2 uRes, uWave;
uniform float uClock, uFlow, uHats, uBass, uPunch, uOpen, uGap;
uniform sampler2D uNoise;
out vec4 color;

const vec2 canvas = vec2(1672.,940.);
float square(float x) { return x*x; }
float lobe(float x) { return exp2(-x*x); }
vec4 grain(vec2 p) { return textureLod(uNoise, (p+.5)/256., 0.) * 2. - 1.; }

// The cross section narrows between anchors. Round off the centre of the
// distance profile as well as the joints so the reflected strip stays continuous.
float rib(vec2 p, vec2 a, vec2 b, float waist, float root, float tip) {
  vec2 ab = b-a;
  float t = clamp(dot(p-a,ab)/dot(ab,ab), 0., 1.);
  float r = waist + root*square(square(1.-t)) + tip*square(square(t));
  vec2 v = (p-a)-ab*t;
  return sqrt(dot(v,v)+.25*r*r) - 1.118034*r;
}

float fuse(float a, float b, float k) {
  return min(a,b) - .25*k*square(max(0.,1.-abs(a-b)/k));
}

// Distance below the lip doubles as the short axis of the fibre grain.
// The long axis slides across a pair of fixed strip lights as the sheet rolls.
vec3 coat(vec3 behind, vec2 p, float d, float density) {
  vec2 grad = vec2(dFdx(d),-dFdy(d));
  float aa = max(.48*canvas.y/uRes.y,.68*length(grad));
  vec2 slope = grad*uRes/canvas;
  float depth = max(0.,-d);
  float along = dot(p,vec2(.023,.017));
  vec4 wrinkle = grain(.011*p+.15*uFlow);
  vec4 thread = grain(vec2(along-.35*uFlow,.30*d)+1.35*wrinkle.xy);
  vec4 satin = grain(p*.48 + .6*thread.zw);
  float fibre = .45*wrinkle.w + .33*thread.z + .22*satin.y;
  float roll = exp2(-.105*depth);
  vec3 n = normalize(vec3(slope*(.62+1.08*roll+.19*fibre)
    +.10*wrinkle.xy+.039*thread.zw+.029*satin.xw, .78));
  vec3 r = reflect(vec3(0.,0.,-1.),n);
  float key = dot(r,vec3(-.44,-.69,.54))-.84;
  float fill = dot(r,vec3(.8,.21,.37))-.72;
  float glint = .72*lobe(25.*key)+.48*lobe(34.*fill);
  float shine = .38*lobe(7.*key)+.24*lobe(9.*fill);
  float rim = exp2(-.65*depth);
  float light = .54+dot(n,vec3(-.22,-.38,.17))+.18*fibre;
  vec3 pink = mix(vec3(.69,0.,.20),vec3(1.08,.015,.53),light);
  pink += vec3(.4,.29,.44)*(shine+.18*roll);
  pink += vec3(.55,.81,.73)*((glint+shine*.31)*max(.1,1.+1.28*fibre)+.47*rim);
  float opacity = mix(density,1.,.80*rim+.20*smoothstep(0.,32.,depth));
  return mix(behind, pink, opacity*(1.-smoothstep(-aa,aa,d)));
}

// A deeper fold of the same film, with small pores at a different scale.
float pores(vec2 q) {
  return cos(q.x) + cos(q.y) + cos(q.x+q.y) + .81;
}

vec3 recess(vec2 p) {
  vec2 q = .021*vec2(p.x-.56*p.y,p.y+.19*p.x);
  q += .87*sin(q.yx*.61 + vec2(.37,-.21)*uClock);
  q += .54*grain(.42*q).xy;
  float farLip = pores(q*1.83 + vec2(.23*uClock,1.31));
  float lip = pores(q+vec2(-.2*uClock,.8));
  float edge = exp2(-13.*abs(lip));
  vec3 c = vec3(.18,0.,.043)*(1.-smoothstep(-.21,.02,farLip));
  c = mix(c,vec3(.30,.001,.065)+vec3(.32,.004,.14)*edge,
    1.-smoothstep(-.03,.025,lip));
  vec2 hole = (p-vec2(839.,420.))/vec2(463.,334.);
  return c*smoothstep(.63,1.11,length(hole)-.28*uOpen);
}

// A bow wave runs from the large left junction. The two scales of strain
// keep the apertures moving under a sustained note and in silence.
vec2 strain(vec2 p) {
  vec2 dir = p-vec2(250.,387.);
  float r = length(dir);
  float wave = (r-2090.*uWave.x)*.012;
  p += dir/max(1.,r) * 24.*uWave.y*lobe(.39*wave)*sin(wave+1.2);
  p -= (p-.5*canvas)*vec2(.047,.063)*(uBass+.69*uPunch);
  p.x += 51.*cos(.0069*p.y)*(.99-.00118*p.x);
  p.y += 21.*sin(.009*p.x+.38);
  p += (31.+11.*uBass)*sin(p.yx*vec2(.0061,.0053)+p*.0021+vec2(.83,-.69)*uClock);
  p += 13.*cos(p*.0081 - p.yx*.0074 + vec2(1.35,-1.13)*uClock);
  return p;
}

// A thin connection pulls out of each lip. Tapers stay pinned when the
// arch rings out after the snap or the operator reverses the gesture.
float strand(vec2 p, vec2 a, vec2 b, float bow, float phase, float width) {
  vec2 ab = b-a;
  float t = clamp(dot(p-a,ab)/dot(ab,ab),0.,1.);
  float slack = 4.*t*(1.-t);
  float flutter = sin(8.2*t+phase+uFlow*4.3)*(4.6+5.*uHats);
  float arc = bow+13.*sin(uClock*2.81+phase)+flutter;
  vec2 v = (p-a)-ab*t + normalize(vec2(-ab.y,ab.x))*slack*arc;
  return length(v) - width - 23.*square(square(1.-slack));
}

void main() {
  vec2 p = strain(vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)*canvas/uRes);
  vec2 left = vec2(226.,385.);
  vec2 knee = vec2(1192.,643.);
  vec2 right = vec2(1534.,502.);
  vec2 elbow = vec2(1428.,166.);
  vec2 arch = vec2(1054.,213.);
  vec2 crown = vec2(522.,110.);
  vec2 heel = vec2(431.,825.);
  float closed = 1.-uOpen;

  // Two welded lips travel up and apart. A lower anchor pulls in the
  // opposite direction, drawing the centre into a handful of fine threads.
  vec2 joint = vec2(802.,342.-195.*uOpen)+24.*sin(vec2(.91,-.62)*uClock);
  vec2 l = joint - uGap*vec2(222.,57.);
  vec2 h = joint + uGap*vec2(266.,31.);
  vec2 foot = mix(vec2(817.,546.),vec2(629.,728.),uOpen);
  foot += vec2(22.,17.)*cos(vec2(.62,1.29)*uClock);

  vec3 c = recess(p);
  float back = rib(p,vec2(-150.,76.),crown,13.,11.,20.);
  back = fuse(back,rib(p,crown,vec2(368.,-152.),12.,10.,4.),95.);
  back = fuse(back,rib(p,left,crown,11.,46.,18.),93.);
  back = fuse(back,rib(p,crown,l,13.,17.,5.),91.);
  back = fuse(back,rib(p,left,heel,8.,35.,22.),135.);
  back = fuse(back,rib(p,heel,vec2(563.,1099.),16.,9.,19.),110.);
  back = fuse(back,rib(p,heel,vec2(-142.,896.),9.,14.,19.),95.);
  back = fuse(back,rib(p,heel,foot,12.,16.,11.),96.);
  back = fuse(back,rib(p,foot,knee,8.,14.,32.),108.);
  back = fuse(back,rib(p,arch,knee,3.,13.,27.),98.);
  back = fuse(back,rib(p,h,foot,.84+48.*closed,10.,11.),76.);
  c = coat(c,p,back,.59);

  float strings = strand(p,foot,l,42.,.8,.72);
  strings = min(strings,strand(p,arch,foot,-31.,2.7,.59));
  strings = min(strings,strand(p,arch,left,61.,.1,1.16));
  strings = min(strings,strand(p,arch,left,38.,1.8,.63));
  strings = min(strings,strand(p,h,mix(left,knee,.37),29.,3.1,.62));
  strings = min(strings,strand(p,heel,mix(left,knee,.35),-15.,4.3,.95));
  float aa = max(.62*canvas.y/uRes.y,.55*fwidth(strings));
  vec3 silk = mix(vec3(.69,.012,.28),vec3(1.,.46,.84),exp2(-.57*abs(strings)));
  c = mix(c,silk,1.-smoothstep(-aa,aa,strings));

  float skin = rib(p,vec2(79.,-173.),left,68.,44.,16.);
  skin = fuse(skin,rib(p,left,vec2(51.,1130.),76.,12.,51.),239.);
  skin = fuse(skin,rib(p,left,knee,5.+24.*closed,105.,49.),208.);
  skin = fuse(skin,rib(p,knee,vec2(729.,1137.),44.,24.,53.),171.);
  skin = fuse(skin,rib(p,knee,right,33.,24.,19.),153.);
  skin = fuse(skin,rib(p,right,vec2(1856.,558.),34.,15.,25.),119.);
  skin = fuse(skin,rib(p,right,elbow,27.,19.,15.),149.);
  skin = fuse(skin,rib(p,elbow,vec2(1940.,-113.),58.,7.,22.),139.);
  skin = fuse(skin,rib(p,elbow,arch,18.,20.,9.),156.);
  skin = fuse(skin,rib(p,arch,vec2(1335.,-205.),42.,12.,42.),164.);
  skin = fuse(skin,rib(p,arch,h,15.+13.*closed,20.,1.),95.);
  skin = fuse(skin,rib(p,h,vec2(1057.,-199.),42.,-30.*uOpen,27.),108.);
  skin = fuse(skin,rib(p,l,vec2(747.,-145.),35.,-26.*uOpen,26.),85.);
  skin = fuse(skin,rib(p,l,left,4.+27.*closed,7.,25.),110.);
  float edge = 945.-.41*(p.x-1130.)-p.y;
  skin = fuse(skin,edge,130.);
  color = vec4(coat(c,p,skin,.94),1.);
}
