// Original WebGL2. Six star currents skim the apparent horizon of a gravitational lens.
import { galaxyTrip, RANDOM, VIEW } from './galaxyTrip'

const LENS = VIEW + `
vec2 center(){
  return (vec2(.035,.012)+(uAim-vec2(0.,.106))-.13*uEye)*min(1.,uRes.x/uRes.y);
}
vec2 orbit(float angle){
  return vec2(cos(angle),.73*sin(angle));
}
// Two nested orbits. Four streams peel off in pairs, opening into the foreground.
vec3 river(int i,float t,float v){
  float f = 1.-t;
  float turn = float(i)*2.76;
  float phase = 6.*t+turn;
  float swell = .012*sin(phase+uTime*.81)+.021*uPressure*sin(uWave-phase);
  float a,r,z;
  if(i<2){
    a = TAU*t+turn+.31;
    z = 3.9+1.3*sin(a);
    r = i==1 ? .35+.091*v+.16*swell : .552+.47*v+.075*sin(2.*a)+swell;
  }else{
    bool outer = i>=4;
    float reach = f*f*f*f;
    a = (i%2==0 ? .035 : 3.32)-f*(4.8-1.1*f);
    if(outer) a -= 1.03-.45*f;
    z = 4.45/(1.+22.*reach);
    float width = (outer ? .073 : .029)+.18*f*f;
    r = (outer ? .463 : .375)+1.62*reach+width*v+swell*(.24+f);
  }
  vec2 p = r*orbit(a)-.46*uEye*(1./z-.25);
  return vec3(center()+spin(.32+uRoll)*p*(uLens/.72),z);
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
  // Texture and stars travel together through the 64-unit wrap.
  vec2 p = vec2(t*32.+uTravel*4.,v*9.+float(vId)*41.);
  vec2 a = noiseAt(p*vec2(1.,.34))+.47*noiseAt(2.*p);
  vec2 grain = noiseAt(p*vec2(2.,4.)+a*.46)+.5*noiseAt(p*vec2(4.,11.));
  float lip = abs(v-.093);
  float fold = abs(v-.49-.1*a.y-.032*grain.x);
  float aa = max(.012,fwidth(v));
  float rim = exp(-lip/aa)*(.012/aa)+.2*exp(-18.*lip);
  float crest = exp(-27.*fold)+.23*exp(-6.*fold);
  float dust = max(0.,.63+.63*a.x+.6*grain.y);
  float body = (.024+.10*exp(-6.*lip)+.15*crest)*dust;
  float mask = smoothstep(0.,.084,t)*(1.-smoothstep(.89,1.,t));
  mask *= smoothstep(0.,.062,v)*(1.-smoothstep(.57,1.,v));
  vec3 c = vec3(.20,.45,.97)*body+vec3(.65,.86,1.)*rim*(.37+.71*dust);
  if(vId==2){
    float fire = max(0.,dust+.3*grain.x);
    c = vec3(1.,.135,.012)*(body*2.5+.48*crest*fire);
    c += vec3(1.,.57,.17)*(rim*(.52+fire)+.36*crest*fire*fire);
  }
  if(vId==0) c *= .16;
  if(vId==1) c *= .51;
  color = vec4(c*mask,.42*mask);
}`

const STAR = LENS + `
${RANDOM}
out vec2 vUv;
out vec3 vColor;
// Stars emerge from the rim. Perspective straightens their paths as they pass the eye.
vec3 spray(float t,vec3 n,float launch){
  float z = .18+3.6*t*t;
  float a = TAU*n.x+.72*t+.37*launch*(1.-t);
  vec2 dir = vec2(cos(a),sin(a));
  vec2 p = .34*dir*vec2(1.,.73);
  p += (dir*(.14+.54*n.y)-uEye)*(1./z-.26);
  return vec3(center()+spin(.32+uRoll)*p*(uLens/.72),z);
}
void main(){
  vec3 n = random3(float(gl_InstanceID)+41.);
  vec3 m = random3(float(gl_InstanceID)+1781.7);
  int i = gl_InstanceID%10;
  if(i==6) i = 1;
  float v = .035+.94*mix(n.x,n.x*n.x,.55);
  float t = fract(n.z-uTravel*.125);
  float hero = pow(m.x,16.);
  float y = float(gl_VertexID/2)/3.;
  float x = float(gl_VertexID%2)*2.-1.;
  float dt = (.00057+.0019*n.y+.013*hero)*(uTrail+.34);
  vec3 p;
  vec2 axis;
  if(i>=7){
    float zoom = uLens/min(1.,uRes.x/uRes.y);
    // Remove build zoom and ignore the kick-only lens change (at most .034).
    float launch = smoothstep(.034,.11,.72+.09*uLoad-zoom);
    float s = t+y*(.004+.006*m.y+.048*hero)*(.38+uTrail+.71*launch);
    p = spray(s,n,launch);
    axis = spray(s+.001,n,launch).xy-p.xy;
  }else{
    float s = t+y*dt;
    p = river(i,s,v);
    axis = river(i,s+.001,v).xy-p.xy;
  }
  axis /= max(.000001,length(axis));
  float width = 1.24/uRes.y+(.001+.007*hero)/max(.48,p.z);
  vec2 q = p.xy+width*(vec2(-axis.y,axis.x)*x+axis*1.1*(2.*y-1.));
  gl_Position = vec4(2.*q*vec2(uRes.y/uRes.x,1.),0.,1.);
  vUv = vec2(x,y);
  vec3 c = mix(vec3(.16,.41,.98),vec3(.84,.91,1.),m.z);
  if(m.z>.96) c = vec3(1.,.61,.32);
  if(i==2) c = vec3(1.,.27,.055);
  float gain = (.07+1.6*m.y*m.y+2.6*hero)/(.81+.21*p.z*p.z);
  if(i==2) gain *= .51;
  if(i>=7) gain *= .57;
  vColor = c*gain*smoothstep(.0,.105,t)*(1.-smoothstep(.82,1.,t));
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
  vec2 q = (gl_FragCoord.xy/uRes-.5)*vec2(aspect,1.)-center();
  vec2 p = spin(-.32-uRoll)*q*(.72/uLens);
  float h = length(p*vec2(1.,1./.73));
  vec2 r = p*(1.-.083/max(.107,h*h));
  vec2 seed = r*vec2(7.,12.)+vec2(1.4*sin(uTravel*TAU/64.),7.);
  vec2 a = noiseAt(seed)+.47*noiseAt(seed*2.5);
  vec2 b = noiseAt(seed*5.+a)+.47*noiseAt(seed*12.)+.21*noiseAt(seed*37.);
  float cloud = abs(r.y+.57*r.x-.35+.145*a.x+.051*b.x);
  float veil = smoothstep(.23,.52,h);
  vec3 sky = vec3(.00054,.0012,.0025);
  sky += vec3(.032,.051,.11)*exp(-cloud*12.)*veil*max(0.,.49+a.y+.46*b.y);
  sky += vec3(.32,.55,1.)*(field(r*48.+4.)*.22+field(r*113.)*(.041+.44*veil));
  float rim = abs(h-.347);
  float aa = max(.0015,fwidth(h));
  sky += vec3(.41,.69,1.)*(.72-.47*p.x)*(.0014/aa*exp(-rim/aa)+.072*exp(-rim*62.));
  // Image the far side of the disk as two arcs around the black central shadow.
  float radiusEye = length(p);
  p *= 1.-.0023/max(.0016,dot(p,p));
  p.y -= .006;
  // Foreshortened spiral arms, bulge and a ragged band of dust on the near side.
  vec2 disk = p*vec2(4.2,55.);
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
  sky += (bulge+galaxy)*(1.-dust)*.83;
  sky += vec3(1.,.47,.16)*exp(-350.*abs(radiusEye-.045));
  sky *= smoothstep(.041,.045,radiusEye);
  color = vec4(sky,1.);
}`

export const galaxyTripV1 = galaxyTrip(1, { SHEET, ICE, STAR, NEBULA })
