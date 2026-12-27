#version 300 es
precision highp float;
uniform vec2 uRes;
uniform int uPart;
uniform float uSteps, uCount, uTide, uDetail;
uniform float uOpen, uClock, uFlow, uPressure, uFlutter;
uniform float uRed, uMid, uReese, uSnare;
uniform vec4 uStrokes;
uniform float uBands[32];

out vec3 vLight;
out float vSide;

const float PI = 3.14159265, TAU = 2.*PI;
vec2 bez(vec2 a, vec2 b, vec2 c, vec2 d, float t) {
  float s = 1.-t;
  return s*s*(a*s+3.*t*b)+t*t*(3.*s*c+t*d);
}
float hash(float n) {
  float k = fract(n*.1031);
  k *= k+33.33;
  return fract(k*(k+k));
}

// Each frequency has a neighbourhood on the cloth. No direct level-to-light drive.
float spectrum(float x) {
  float band = clamp(x,0.,1.)*31.;
  int i = min(30,int(band));
  return mix(uBands[i],uBands[i+1],smoothstep(0.,1.,band-float(i)));
}
float kick(float x) {
  vec4 d = (uStrokes*1.85-x)*11.;
  return dot(exp2(-d*d)-.52*exp2(-.72*(d-1.45)*(d-1.45)),vec4(1.));
}

vec2 pivot, centre;
float bass, strand, seed, time, red, jitter;

// Trefoil with two counter-running bundles. The depth wave alternates the near strand
// at all three crossings. At zero and one both bundles pass through the same eye.
vec3 knot(float t, float side) {
  float a = TAU*t;
  float p = TAU*strand + side*(uFlow*.93-a*3.);
  float s = sin(PI*t), twist = 5.*a-uFlow*1.7;
  float width = s*(.049*side*sin(twist)+.054*cos(p)+.012*sin(p*3.+a*7.+time));
  float z = .66*sin(3.*a)+s*(.23*sin(p)+.2*side*cos(twist));
  float drift = .22*sin(time*.68);
  vec2 loop = vec2(sin(a)+2.*sin(2.*a), 2.*cos(2.*a)-cos(a)-1.);
  vec2 q = mat2(cos(drift),sin(drift),-sin(drift),cos(drift))*loop;
  q *= vec2(.083,.116)*(1.+.09*z+.12*bass);
  q += vec2(.68*cos(3.*a),sin(3.*a))*width;
  q += s*vec2(.013*sin(p+8.*a),.019*cos(p-5.*a))*sin(p+a+time);
  q.y += s*(.021*kick(t)+jitter*sin(43.*t+time));
  return vec3(centre+q,z);
}

// In design space (16:9, y down), the two rails of the lip share the cusp but
// enclose a hollow. Their moving tangents fan into striations in the shoulder.
vec3 curl(float t) {
  float r = strand;
  float e = r*r*(2.76-1.76*r)+.007*sin(PI*r)*sin(78.*r-1.35*uFlow+9.*t);
  float z = sin(TAU*r-.9*t+.32*time);
  vec2 peak = mix(vec2(.540,.296),vec2(.378,-.107),e);
  vec2 tip = mix(vec2(.625,.438),vec2(.675,.412),e);
  vec2 p;
  if (t < .52) {
    p = bez(pivot, mix(vec2(.310,.431),vec2(.098,.450),e),
      mix(vec2(.442,.294),vec2(.144,-.073),e), peak, t/.52);
  } else {
    p = bez(peak, mix(vec2(.637,.298),vec2(.612,-.141),e),
      mix(vec2(.655,.403),vec2(.741,.310),e), tip,(t-.52)/.48);
  }
  float flare = sin(PI*t), shoulder = sin(PI*r)*flare;
  float ripple = 16.*t - 2.7*uFlow + r*8.;
  p.x += shoulder*(.025*sin(ripple)+.05*z-.052*bass);
  p.y += shoulder*(.025*cos(ripple)+.008*sin(28.*r-1.5*time+11.*t));
  p.x += smoothstep(0.,1.,t)*(.018*sin(time*.76)-.041*bass);
  p.y += smoothstep(0.,1.,t)*(.025*cos(time*.98)+.084*bass);
  p.y += flare*(.026*cos(6.*t-time)-.123*bass+.041*kick(t));
  p.y += flare*jitter*sin(37.*t-3.*time+seed);
  return vec3(p,z);
}

vec3 roof(float t) {
  float a = TAU*strand + 8.*t + .68*sin(10.*t-1.15*uFlow) - .64*uFlow;
  float z = sin(a);
  float r = .5+.5*cos(a);
  vec2 apex = mix(vec2(.386,.078),vec2(.386,.192),r);
  vec2 tip = mix(vec2(.686,.413),vec2(.647,.451),r);
  vec2 p;
  if (t < .53) {
    p = bez(mix(vec2(-.30,.179),vec2(-.30,.096),r),
      mix(vec2(.102,-.104),vec2(-.036,.540),r),
      mix(vec2(.171,.151),vec2(.179,.259),r),apex,t/.53);
  } else {
    p = bez(apex,mix(vec2(.596,.010),vec2(.604,.124),r),
      mix(vec2(.721,.269),vec2(.732,.350),r),tip,(t-.53)/.47);
  }
  float crest = smoothstep(.3,.97,t);
  p.x += .073*z*sin(PI*t)+crest*(.018*sin(time*.76)-.041*bass);
  p.y += sin(PI*t)*(.016*sin(13.*t-2.*uFlow)+.008*cos(17.*t+a*2.+uFlow)-.062*bass);
  p.y += crest*(.025*cos(time*.98)+.084*bass);
  p.y += .5*jitter*sin(79.*t-3.*time+6.*z)+.023*kick(1.-t);
  return vec3(p,z);
}

// The leading edge runs through the eye. The other threads slip underneath it.
vec3 fan(float t) {
  float a = TAU*strand + 4.*t - .43*uFlow;
  float r = .5-.5*cos(a), z = sin(a);
  vec2 start = mix(pivot,centre,uOpen);
  vec2 p = bez(start, vec2(.23,.531+.162*r),vec2(.171,.53+.049*z),
               vec2(-.273,-.047+.921*r),t);
  p.x += .041*sin(PI*t)*z;
  p.y += sin(PI*t)*(.02*sin(8.*t+uFlow+2.*r)-.062*bass+.044*kick(t));
  p.y += jitter*t*sin(61.*t+1.5*time+7.*r);
  return vec3(p,z);
}

vec3 wake(float t) {
  float x = mix(-.28,1.31,t);
  float shift = x-.30;
  float a = TAU*strand+5.*x+.49*sin(12.*x-uFlow)-.6*uFlow;
  float z = sin(a);
  float width = .071+.29*shift*shift+.236*exp2(-12.*(x+.075)*(x+.075));
  float y = .787+.077*sin(4.8*shift)+.022*sin(6.*x-.69*time);
  y += width*(.76*cos(a)+.29*sin(2.*a+5.*x)-.12*z);
  y += .043*kick(abs(x-.343))-.072*bass*cos(5.*x+z);
  y += jitter*sin(58.*x-3.*uFlow+seed);
  return vec3(x+.068*z,y,z);
}

vec3 fire(float t, vec2 start) {
  float l = t*1.57;
  float a = TAU*strand + 4.1*l + .43*red;
  float w = 18.*l + red;
  float p = a + .64*sin(w+.7*uReese) + .23*sin(2.*w-.3*red);
  float z = sin(p);
  float width = (.174+.042*uTide*uMid)*l+.011*sin(PI*t);
  float y = .607-.03*l+.032*sin(w*.42)*l;
  y += width*(.64*cos(p)+.21*sin(2.*p+3.*l)+.37*sin(w+3.*a+.58*sin(2.*w+a)));
  y += l*(.036+.041*uReese*uTide)*sin(w+.49*z+.48*sin(2.*w));
  y += .057*uTide*uMid*l*cos(7.*l+.52*red);
  float spread = smoothstep(0.,.155,t);
  y += spread*(.049*kick(t)-.024*uSnare*cos(17.*l-red+z))*uTide;
  y += spread*jitter*sin(l*68.+seed+red*2.);
  vec2 p0 = vec2(.352+.648*l+.024*z*l,y);
  p0 += (start-vec2(.352,.607))*(1.-smoothstep(0.,.74,t));
  return vec3(p0,z);
}

// Strands which miss the pinch keep travelling under the other wave.
vec3 undertow(float t) {
  float a = TAU*strand+.56*uFlow+5.*t;
  float z = sin(a), r = .5+.5*cos(a);
  vec2 eye = mix(pivot,centre,uOpen) + vec2(.024*z,.039*cos(a))*(.27+seed);
  vec2 p;
  if (t < .39) {
    p = bez(vec2(-.16,.28+.32*r),vec2(.137+.04*z,.146+.424*r),
      eye-vec2(.069+.081*r,.158-.094*r),eye,t/.39);
  } else {
    p = bez(eye,eye+vec2(.062+.117*r,.164-.12*r),vec2(.545+.087*z,.905-.242*r),
      vec2(1.23,.854+.236*z),(t-.39)/.61);
  }
  float d = abs(t-.39);
  p.y += (.018*sin(25.*t-2.*uFlow+z)+.027*kick(d)-.053*bass)*smoothstep(0.,.2,d);
  p.y += jitter*sin(61.*t-3.*uFlow+5.*a+seed);
  return vec3(p,z);
}

// A few of the closest filaments sweep through focus together.
vec3 sweep(float t) {
  float x = mix(-.20,1.21,t);
  float r = strand*2.-1.;
  float a = .54*uFlow+3.*r+5.*x;
  float y = .852+.25*(x-.46)+.028*sin(5.*x-.6*time);
  y += .40*(1.-smoothstep(-.24,.465,x))*(r+.33*r*r);
  y += smoothstep(.28,1.,x)*(.225*sin(a)-.089);
  y += .019*kick(abs(x-.36))-.042*bass+.28*jitter*sin(31.*t+3.*r-uFlow);
  return vec3(x,y,sin(a));
}

vec3 curve(float t) {
  if (uPart == 0) {
    vec3 p = curl(t);
    if (uOpen > 0.) p = mix(p,knot(t,1.),uOpen);
    return p;
  }
  if (uPart == 1) return roof(t);
  if (uPart == 2) return fan(t);
  if (uPart == 3) return wake(t);
  if (uPart == 6) return undertow(t);
  if (uPart == 7) return sweep(t);
  vec3 p = fire(t,pivot);
  if (uOpen > 0.) {
    vec3 braid;
    if (t < .56) braid = knot(t/.56,-1.);
    else braid = fire((t-.56)/.44,centre);
    p = mix(p,braid,uOpen);
  }
  return p;
}

void main() {
  float id = float(gl_InstanceID);
  strand = (id+.5)/uCount;
  seed = hash(id+41.);
  float t = float(gl_VertexID/2)/uSteps;
  float side = (gl_VertexID & 1)==0 ? -1. : 1.;
  time = uClock;
  red = uRed;
  bass = uTide*uPressure;
  pivot = vec2(.352+.012*sin(.79*time)+.021*bass, .598+.012*cos(.84*time)-.035*bass);
  centre = vec2(.462+.032*sin(.74*time), .606+.03*sin(time)-.026*bass);
  jitter = (.0017+.007*spectrum(strand)+.006*uFlutter)*uDetail;

  float aspect = uRes.x/uRes.y;
  float crop = clamp(sqrt(aspect*9./16.),.58,1.25);
  vec2 scale = vec2(uRes.x/crop,uRes.y);
  float pixel = min(scale.x/1672.,scale.y/941.);
  float width = max(1.35,1.57*pixel);
  float energy = min(1.,1.57*pixel/width);
  vec2 p, tangent;
  if (uPart == 5) {
    // Constant stream of shards. Drums redirect them away from the contact.
    float age = fract(.72*time + hash(id+83.));
    bool trail = id < 3.;
    float direction = trail ? -.54+.15*id+.06*sin(time+id*2.) : -.58+.29*sin(19.*seed+time);
    direction += uDetail*(.61*uSnare+.23*uFlutter)*cos(id*4.)*(trail ? .18 : 1.);
    vec2 ray = vec2(cos(direction)*.61,sin(direction));
    float length0 = mix(.021,.32,seed*seed);
    float dist = trail ? t*(.282-.057*id+.036*sin(2.*time+id)) : (age*age+.11*t)*length0;
    p = mix(pivot,centre,uOpen)+ray*dist;
    tangent = ray;
    width *= trail ? .86 : 1.;
    float line = trail ? (1.12+.75*sin(17.*t-5.*time+id))*(1.-smoothstep(.79,1.,t)) : 2.1*sin(PI*age)*sin(PI*t);
    vLight = vec3(0.,0.,energy*line);
  } else {
    vec3 pos = curve(t);
    p = pos.xy;
    tangent = (t>.999 ? p-curve(t-.0008).xy : curve(t+.0008).xy-p);
    float focus = .65+.35*pos.z;
    float density = (.28+.86*focus)*(.31+1.61*seed*seed);
    float falloff = uPart==0 ? 1.-.83*smoothstep(.83,1.,t)*(1.-uOpen) : 1.;
    if (uPart==1) {
      density *= .64;
      falloff *= 1.-smoothstep(.92,1.,t);
    }
    if (uPart==3) {
      float soft = (1.-smoothstep(.0,.41,p.x))*smoothstep(.50,.90,p.y);
      width *= 1.+2.55*soft;
      density *= (.73-.46*smoothstep(.25,1.,p.x))*(1.-.57*soft);
    }
    if (uPart==6) {
      density *= (.37+.19*seed)*(1.-.74*smoothstep(.53,.91,t));
      width *= .86;
    }
    if (uPart==7) {
      float near = 1.-smoothstep(.0,.47,p.x);
      width *= 1.+near*(1.6+2.7*strand);
      density = (.34+1.11*near)*(.66+.53*focus)*(1.-.69*smoothstep(.39,.81,p.x));
    }
    float grain = .80+.20*sin(47.*t-3.*uFlow+seed*53.);
    float gain = density * energy * grain * falloff;
    float dist = length((p-mix(pivot,centre,uOpen))*vec2(1.78,1.));
    float fray = 1.-smoothstep(.0,.083,dist);
    float hot = uPart==4 ? 1. : 0.;
    if (uPart==6) hot = smoothstep(.62,.93,seed)*(1.-smoothstep(.045,.217,dist));
    vLight = gain*vec3((1.-hot)*.80, hot*1.06, .19*fray*fray);
  }

  vec2 n = tangent.yx*scale.yx*vec2(-1.,1.);
  vec2 posPx = (p-vec2(.46,.5))*scale + vec2(.46,.5)*uRes;
  posPx += side*width*n/max(length(n),.000001);
  vSide = side;
  gl_Position = vec4((posPx/uRes-.5)*vec2(2.,-2.),0.,1.);
}
