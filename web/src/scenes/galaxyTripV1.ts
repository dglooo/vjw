// Original WebGL2. Six star currents skim the apparent horizon of a gravitational lens.
import { galaxyTrip, RANDOM, VIEW } from './galaxyTrip'

const LENS = VIEW + `
vec2 center(){
  return vec2(.254,.145) + .52*(uAim-vec2(0.,.106));
}
vec2 bezier(vec2 a,vec2 b,vec2 c,vec2 d,float t){
  float h = 1.-t;
  return h*h*(h*a+3.*t*b) + t*t*(3.*h*c+t*d);
}
// Rails are specified in the reference camera. Lift each ribbon to its own depth
// before applying the moving camera. The closest rail folds underneath itself.
vec3 river(int i,float t,float v){
  vec2 a,b;
  float z = 1.45+4.*t;
  if(i==0){
    a = bezier(vec2(-.48,-.43),vec2(-.16,.21),vec2(.25,.46),vec2(.69,.68),t);
    b = bezier(vec2(.44,-.56),vec2(.27,.23),vec2(.36,.54),vec2(.65,.675),t);
  }else if(i==1){
    float phi = 6.7*t-1.42;
    vec2 dir = vec2(cos(phi),sin(phi));
    a = vec2(.754,.355)+vec2(.5625,-1.)*(spin(.37)*(dir*vec2(.38,.194)));
    b = vec2(.733,.26)+vec2(.5625,-1.)*(spin(.29)*(dir*vec2(.72,.42)));
    z = 3.3+1.7*cos(phi);
  }else if(i==2){
    a = bezier(vec2(-.32,.35),vec2(.35,.53),vec2(.47,1.17),vec2(1.12,.035),t);
    b = bezier(vec2(-.32,.08),vec2(.36,.64),vec2(.59,.98),vec2(1.12,.14),t);
  }else if(i==3){
    a = bezier(vec2(-.35,-.11),vec2(.16,.71),vec2(.56,1.),vec2(1.16,.23),t);
    b = bezier(vec2(-.2,-.47),vec2(.42,.73),vec2(.48,.82),vec2(1.18,.34),t);
  }else if(i==4){
    a = bezier(vec2(-.29,.04),vec2(.06,.64),vec2(.54,.15),vec2(.98,-.23),t);
    b = bezier(vec2(-.32,-.04),vec2(.07,.57),vec2(.51,.03),vec2(.86,-.32),t);
  }else{
    a = bezier(vec2(-.48,.22),vec2(.25,.77),vec2(.72,1.09),vec2(1.27,.01),t);
    vec2 left = bezier(vec2(-.58,1.59),vec2(.42,.65),vec2(.65,.85),vec2(1.37,.21),t);
    vec2 right = bezier(vec2(2.15,1.87),vec2(.57,.91),vec2(.87,.52),vec2(1.44,.39),t);
    float turn = smoothstep(.26,.92,v);
    b = mix(left,right,turn);
    z = .62+2.32*t;
  }
  float bend = 7.*t+1.85*v+float(i)*3.;
  vec2 q = mix(a,b,v)-vec2(.754,.355);
  float w = 1.32*uTime+float(i)*5.;
  float rise = .036*sin(w+5.*t)+.019*sin(.61*w-bend);
  rise += .031*uPressure*sin(uWave-bend);
  q.y += (i==1?.29:1.)*rise;
  q.x += .019*sin(w*.46+bend);
  float aspect = uRes.x/uRes.y;
  float zoom = uLens/(.72*min(1.,aspect));
  vec2 p = vec2(1.77778,-1.)*q*(z/.72);
  p = spin(uRoll)*((p-uEye)*(.72/z));
  vec2 screen = center()+p*vec2(.5625,1.)*mix(1.,zoom,.69);
  return vec3(screen*vec2(aspect,1.),z);
}
`
const SHEET = LENS + `
out vec2 vArc;
flat out int vId;
void main(){
  float t = float(gl_VertexID/2)/384.;
  float v = float(gl_InstanceID%32+gl_VertexID%2)/32.;
  vId = gl_InstanceID/32;
  vec3 p = river(vId,t,v);
  gl_Position = vec4(2.*p.xy*vec2(uRes.y/uRes.x,1.),0.,1.);
  vArc = vec2(t,v);
}`

const ICE = VIEW + `
in vec2 vArc;
flat in int vId;
out vec4 color;
void main(){
  float t = vArc.x, v = vArc.y;
  vec2 p = vec2(t*32.+uTravel*4.,v*11.+float(vId)*41.);
  // One full travel cycle shifts p.x by exactly one texture period.
  vec2 drift = vec2(3.2*sin(uTravel*TAU/64.),.061*uTime);
  vec2 a = noiseAt(vec2(8.*t,p.y*.25)+drift)+.48*noiseAt(p*vec2(1.,.63))+.23*noiseAt(p*vec2(2.,1.7));
  vec2 b = noiseAt(p*vec2(1.,2.)+a*.61)+.52*noiseAt(p*vec2(2.,6.));
  float filaments = noiseAt(p*vec2(1.,15.)+b*.57).y+.62*noiseAt(p*vec2(2.,41.)).x;
  float mist = max(.0,.46+a.x+.66*b.y+.56*filaments);
  float edge = abs(v-.048);
  float thin = exp(-edge*190.)+.31*exp(-edge*34.);
  float rim = exp(-edge*6.);
  float crease = exp(-abs(v-.62-.13*a.y-.064*b.x)*37.);
  float mask = smoothstep(.0,.08,t)*(1.-smoothstep(.87,1.,t));
  mask *= smoothstep(0.,.045,v)*(1.-smoothstep(.7,1.,v));
  vec3 c = vec3(.32,.54,.93)*(.009+.06*mist*mist+.047*rim+.033*crease);
  c += vec3(.52,.71,1.)*thin*mist*.61;
  float silk = max(0.,filaments+.36*b.y);
  float wisps = smoothstep(.21,.42,noiseAt(p*vec2(13.,9.)+a*.29).x);
  c += vec3(.32,.53,.94)*(.51*silk*silk+.56*wisps)*(.35+rim);
  if(vId==0) c *= .49;
  if(vId==1) c *= .59;
  if(vId==5) c *= .62+.62*exp(-abs(v-.44)*29.);
  if(vId==2){
    float d = abs(v-.51-.45*a.x-.18*b.x);
    vec2 lava = noiseAt(p*vec2(3.,2.)+a*2.+b*.59)+.43*noiseAt(p*7.);
    float crack = abs(lava.x+.32*b.y);
    float glow = .46*exp(-8.*d)+exp(-d*28.);
    float sparks = exp(-crack*23.)+.15*exp(-abs(lava.y)*44.);
    c = vec3(1.,.109,.007)*(glow*(.61+sparks*3.)+.053*sparks)*(.9+1.42*lava.y);
    c += vec3(1.,.49,.055)*glow*glow*sparks*1.7;
  }
  color = vec4(max(c,vec3(0.))*mask,mask*.72);
}`

const STAR = LENS + `
${RANDOM}
out vec2 vUv;
out vec3 vColor;
void main(){
  vec3 n = random3(float(gl_InstanceID)+41.);
  vec3 m = random3(float(gl_InstanceID)+1781.7);
  int i = gl_InstanceID%10;
  if(i>7) i = 5;
  else if(i>5) i = 1;
  float v = .04+.94*mix(n.x,n.x*n.x,.77);
  if(i==0 || i==5) v = n.x;
  float t = fract(n.z-uTravel*.125);
  float hero = pow(m.x,13.);
  float giant = pow(m.x,51.)*m.y*m.y;
  float y = float(gl_VertexID/2)/3.;
  float x = float(gl_VertexID%2)*2.-1.;
  float dt = (.00046+.002*n.y+.023*hero+.061*giant)*(uTrail+.29);
  if(i==1) dt *= .63;
  if(i==5) dt *= 1.8;
  float s = t+y*dt;
  vec3 p = river(i,s,v);
  vec2 axis = river(i,s+.001,v).xy-p.xy;
  axis /= max(.000001,length(axis));
  float width = 1.08/uRes.y+(.0007+.004*hero+.021*giant)/p.z;
  if(i==5) width *= 1.+giant*2.1;
  vec2 q = p.xy+width*(vec2(-axis.y,axis.x)*x+axis*1.1*(2.*y-1.));
  gl_Position = vec4(2.*q*vec2(uRes.y/uRes.x,1.),0.,1.);
  vUv = vec2(x,y);
  vec3 c = mix(vec3(.12,.36,.92),vec3(.82,.88,1.),m.z);
  if(m.z>.96) c = vec3(1.,.61,.32);
  if(i==2) c = vec3(.68,.095,.008);
  float gain = (.09+2.3*m.y*m.y+4.1*hero)/(.56+.22*p.z*p.z);
  if(i==2) gain *= .34;
  if(i==1) gain *= .68;
  if(i==5) gain *= .76;
  vColor = c*gain*smoothstep(.0,.115,t)*(1.-smoothstep(.84,1.,t));
}`

const NEBULA = LENS + `
out vec4 color;
float field(vec2 p){
  vec2 cell = floor(p);
  vec2 shift = noiseAt(cell+.5)*.77;
  vec2 d = fract(p)-.5-shift;
  return exp(-dot(d,d)*231.)*smoothstep(.19,.43,shift.y);
}
void main(){
  float aspect = uRes.x/uRes.y;
  vec2 q = (gl_FragCoord.xy/uRes-.5-center())*vec2(aspect,1.);
  vec2 r = spin(-uRoll)*q;
  vec2 p = spin(-.37)*r/min(aspect,1.);
  float h = length(p);
  vec2 seed = r*vec2(7.,12.)+vec2(1.4*sin(uTravel*TAU/64.),7.);
  vec2 a = noiseAt(seed)+.47*noiseAt(seed*2.5);
  vec2 b = noiseAt(seed*5.+a)+.47*noiseAt(seed*12.)+.21*noiseAt(seed*37.);
  float cloud = abs(r.y+.57*r.x-.35+.145*a.x+.051*b.x);
  float veil = smoothstep(.23,.52,h);
  vec3 sky = vec3(.00054,.0012,.0025);
  sky += vec3(.032,.051,.11)*exp(-cloud*12.)*veil*max(0.,.49+a.y+.46*b.y);
  sky += vec3(.32,.55,1.)*(field(r*48.+4.)*.22+field(r*113.)*(.041+.44*veil));
  // Foreshortened spiral arms, bulge and a ragged band of dust on the near side.
  vec2 disk = p*vec2(5.3,68.);
  vec2 f = noiseAt(disk*vec2(24.,5.))+.53*noiseAt(disk*vec2(61.,13.));
  vec2 grain = noiseAt(disk*vec2(112.,11.))+.46*noiseAt(disk*vec2(213.,27.));
  float radius = length(disk)+.033*f.x+.021*grain.y;
  float angle = atan(disk.y,disk.x+.0001)-.038*uTime;
  float arm = .5+.5*cos(3.*angle-17.*log(1.+2.*radius)+1.85*f.y);
  float surface = (.09+.86*arm*arm)*(1.-smoothstep(.31,1.09,radius))*max(0.,1.+1.32*f.x+1.63*grain.y);
  vec3 bulge = vec3(1.,.54,.29)*exp(-length(p*vec2(32.,116.)))*1.84;
  bulge += vec3(1.,1.06,1.1)*exp(-length(p*vec2(78.,267.)))*5.;
  float lane = abs(disk.y+.24-.104*f.x-.14*disk.x*disk.x+.085*grain.y);
  float dust = .986*(1.-smoothstep(.053,.171,lane))*(1.-smoothstep(.21,.73,abs(disk.x)));
  vec3 galaxy = mix(vec3(1.,.51,.28),vec3(.12,.22,.49),smoothstep(.08,.61,radius))*surface;
  sky += (bulge+galaxy)*(1.-dust);
  color = vec4(sky,1.);
}`

export const galaxyTripV1 = galaxyTrip(1, { SHEET, ICE, STAR, NEBULA })
