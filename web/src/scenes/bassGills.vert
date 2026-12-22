#version 300 es
precision highp float;
precision highp int;
uniform int uPart;
uniform vec2 uRes;
uniform float uStroke, uOpen, uTime, uPressure, uHats, uGills;
uniform vec4 uDust;
out vec2 vUV;
out vec3 vWorld;
out vec4 vDetail;

const vec2 hub = vec2(836.,470.5);
const float lens = 690.;
const float tau = 6.283185307;
vec2 viewSize() { return uRes * max(941./uRes.y,1360./uRes.x); }

float seed(vec2 p) {
  vec3 q = fract(p.xyx * vec3(.1031,.103,.0973));
  q += dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}

// Centre lines of the seven wet ridges, measured in the study at 60 px stations.
const float ribs[70] = float[70](
   13., 24., 81.,124.,143.,176.,236.,281.,273.,226.,
  196.,213.,234.,251.,273.,297.,325.,341.,353.,348.,
  380.,389.,398.,432.,454.,460.,441.,418.,423.,422.,
  513.,517.,534.,550.,554.,537.,520.,514.,539.,550.,
  587.,620.,645.,645.,628.,614.,594.,569.,596.,607.,
  660.,690.,710.,729.,741.,729.,692.,632.,626.,688.,
  861.,841.,826.,817.,819.,810.,777.,721.,684.,789.
);

float ridge(int i, float x) {
  if (i==0) return -hub.y;
  if (i==8) return hub.y;
  float t = (hub.x-x)/60.;
  int k = min(8,int(t)), start = 10*(i-1);
  float a = ribs[start+max(k-1,0)], b = ribs[start+k];
  float c = ribs[start+k+1], d = ribs[start+min(k+2,9)];
  t -= float(k);
  return b+.5*t*((c-a)+t*((2.*a-5.*b+4.*c-d)+t*(3.*(b-c)+d-a)))-hub.y;
}

// Propagate the pressure front from the flange to the tips after each kick.
float pulse(float s) {
  vec4 t = max(vec4(0.),uDust-.28*s);
  return dot(sin(19.*t)*exp(-8.*t),vec4(1.));
}

vec3 hinge(vec2 uv, float s, float arch, float side, float push) {
  // The upper mantle tapers into the first rib. Both meet at one tip.
  float id = arch==0. ? smoothstep(.57,1.,s) : arch;
  float phase = 2.75*uTime-6.*s+1.28*id+.22*side;
  float wave = sin(phase)+.47*sin(phase*1.65-.6*id);
  float motion = uGills*(wave*(.45+.62*uPressure)+1.2*push);
  float pin = smoothstep(377.,448.,length(uv))*smoothstep(.0,.32,s);
  float reach = pin*s;
  float flare = smoothstep(.03*abs(id-4.),.81+.04*abs(id-4.),uOpen);
  float curl = .47*(1.-flare)+.07*sin(1.84*id+.8)
             +.068*motion-.115*uPressure*uGills;
  float extra = viewSize().x*.5-hub.x;
  float x = uv.x+(extra+50.*flare)*smoothstep(.0,1.,s)*pin;
  float arm = pin*(x-296.);
  float z = -.59*arm*sin(curl);
  x -= arm*(1.-cos(curl));
  float lift = 16.*motion+13.*uGills*sin(1.73*uTime-3.*s+id);
  float y = uv.y+reach*(lift+uv.y*(.16*flare-.092));
  y += reach*flare*uv.y*min(.34,viewSize().y/941.-1.);
  if (arch==0.) {
    float crest = smoothstep(.14,.42,s)*(1.-smoothstep(.61,.98,s));
    y -= crest*mix(37.,min(120.,viewSize().y*.5-438.),flare);
  }
  return vec3(side*x,y,z);
}

// Neighbouring pleats share their crests. Between them a curved membrane
// folds into its own recess and rolls back out as pressure rises.
vec3 tissue(int band, float side, float s, float t) {
  float x = 296.+540.*s;
  float a = ridge(band,x), b = ridge(band+1,x);
  vUV = vec2(side*x,mix(a,b,t));
  float hit = pulse(s);
  vec3 from = hinge(vec2(x,a),s,float(band),side,hit);
  vec3 to = hinge(vec2(x,b),s,float(band+1),side,hit);
  vec3 p = mix(from,to,t);
  float pin = smoothstep(377.,446.,length(vUV))*smoothstep(0.,.46,s);
  float rib = sin(.5*tau*t);
  rib = mix(rib,rib*rib,(1.-uOpen)*s);
  float gap = (b-a)*pin;
  float depth = .225-.145*uOpen;
  float tremor = sin(24.*s+float(band)*1.2-8.*uTime);
  p.z -= gap*rib*(depth+.03*uGills*uHats*tremor);
  p.x -= side*gap*rib*depth*.46*s*s;
  p.y += gap*(.28*depth*sin(tau*t)+.038*rib*tremor*uHats*uGills);
  vDetail = vec4(s,t,rib,pin);
  return p;
}

// Fine, nearly transparent rays extend the attached tissue into open water.
vec3 filament(int i, float edge) {
  float id = float(gl_InstanceID);
  float a = seed(vec2(id,13.)), b = seed(vec2(id,17.)), c = seed(vec2(id,23.));
  float side = gl_InstanceID%2==0 ? -1. : 1.;
  int arch = 1+(gl_InstanceID/2)%7;
  float t = (a-.5)*.94;
  vec3 p = tissue(t<0. ? arch-1 : arch,side,.87+.09*c,t<0. ? 1.+t : t);
  float f = float(i)/16.;
  float reach = 87.+213.*b*b;
  float phase = float(arch)*1.13+side*.4+c-.62*reach*.01;
  float drift = uGills*(8.*sin(3.4*uTime+phase-5.*f)+
                 5.*(1.+uHats)*sin(phase+4.*uTime-7.*f));
  float lift = (float(arch)-4.)*.14+t*.62;
  p.x += side*f*reach*(1.-.09*f);
  p.y += reach*f*(lift+.24*f*sin(phase+4.*f))+drift*f;
  p.z -= f*(29.+65.*c);
  float w = 2.*edge-1.;
  p.y += w*(1.3-.45*f)*viewSize().x/uRes.x;
  vDetail = vec4(f,w,b,c);
  return p;
}

vec3 speaker(int i, float edge) {
  float angle = tau*float(i)/192.;
  vec2 dir = vec2(cos(angle),sin(angle));
  float band = float(gl_InstanceID)+edge;
  float r = band<32. ? band*3.125 : band<80. ? 100.+(band-32.)*3.5
          : band<112. ? 268.+(band-80.)*2. : 332.+(band-112.)*2.75;
  vUV = vec2(1.,-.8)+r*dir;
  float dome = -124.+63.*sqrt(max(0.,1.-r*r*.0001));
  float cone = -124.+118.*(r-100.)/168.;
  float halfRoll = (r-300.)/32.;
  float rubber = -6.+26.*sqrt(max(0.,1.-halfRoll*halfRoll));
  float z = r<100. ? dome : r<268. ? cone : rubber;
  // Inverse projection at rest. The basket is rigid. Rubber rolls out
  // under tension while the woven cone and dome travel along the axis.
  vec3 p = vec3(vUV*(1.-z/lens),z);
  float flex = 1.-smoothstep(252.,332.,r);
  p.z += 143.*uStroke*flex*(1.-.66*smoothstep(118.,277.,r));
  p.xy += dir*6.*uStroke*flex*smoothstep(229.,283.,r);
  vDetail = vec4(dir,r,flex);
  return p;
}

vec3 bubble() {
  float id = float(gl_VertexID);
  float a = seed(vec2(id,11.)), b = seed(vec2(id,39.));
  float c = seed(vec2(id,57.)), d = seed(vec2(id,91.));
  int kind = gl_VertexID%8;
  vec3 p;
  float size, fade;
  if (kind==0) {
    float t = fract(a+uTime*(.032+.069*c));
    p = vec3((vec2(b,1.-t)-.5)*viewSize(),185.*(d-.3));
    p.x += 16.*sin(7.*t+c*17.);
    size = 1.5+17.*pow(d,11.);
    fade = .65*smoothstep(128.,371.,length(p.xy))*sin(t*tau*.5);
  } else if (kind==1) {
    // Liquid peels away from the moving crest and rises in the wake.
    float t = fract(a+uTime*(.42+.28*d));
    float s = .28+.72*b, x = 296.+540.*s;
    int arch = 1+int(7.*c);
    float side = gl_VertexID%16<8 ? -1. : 1.;
    p = hinge(vec2(x,ridge(arch,x)),s,float(arch),side,pulse(s));
    p.x += side*(t*(18.+77.*a)+9.*sin(6.*t+id));
    p.y -= (73.+117.*b)*t*t-15.*sin(5.*t+id);
    p.z += 70.*t;
    size = 1.6+12.*pow(d,10.);
    fade = .78*smoothstep(.0,.15,t)*(1.-smoothstep(.46,1.,t));
  } else {
    float t = uDust[(gl_VertexID/8)%4];
    if (t>=.81) return vec3(-10000.,0.,0.);
    float r = (204.+56.*b)+(1.-exp(-3.8*t))*(142.+142.*c*c);
    float angle = a*tau+.13*t*(c-.5);
    p = vec3(r*vec2(cos(angle),sin(angle)),44.*t);
    p.y -= 110.*t*t*(1.+b);
    size = 1.2+8.*pow(d,17.);
    fade = .81*smoothstep(.0,.05,t)*(1.-smoothstep(.13,.81,t));
  }
  gl_PointSize = max(1.,size*uRes.x/viewSize().x);
  vDetail = vec4(gl_PointSize,c,fade,d);
  return p;
}

void main() {
  gl_PointSize = 1.;
  vUV = vec2(0.);
  vDetail = vec4(0.);
  int i = gl_VertexID/2;
  float edge = float(gl_VertexID%2);
  if (uPart==0) {
    vUV = (vec2(float(i),edge)-.5)*viewSize();
    vWorld = vec3(vUV,0.);
  } else if (uPart==1) {
    int index = gl_InstanceID/24;
    vWorld = tissue(index%8,index<8 ? -1. : 1.,float(i)/96.,(float(gl_InstanceID%24)+edge)/24.);
  } else if (uPart==2) vWorld = speaker(i,edge);
  else if (uPart==4) vWorld = filament(i,edge);
  else vWorld = bubble();
  gl_Position = vec4(vWorld.xy*vec2(2.,-2.)/viewSize(),0.,1.-vWorld.z/lens);
}
