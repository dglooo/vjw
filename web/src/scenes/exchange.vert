
// РОКИРОВКА · VeeJay Wizard
uniform vec2 uRes;
uniform bool uTile;
uniform float uTurn, uLag, uGap, uClock, uTravel, uTail, uPitch, uRoll, uSpray, uVoices;
out vec4 vLight, vGrain;
out float vSize;

mat2 spin(float angle) {
  float c = cos(angle), s = sin(angle);
  return mat2(c,s,-s,c);
}
vec3 dice(uint i) { return vec3(hash(i),hash(i+1u),hash(i+2u)); }

void main() {
  uint id = uint(gl_VertexID), i = id*23u + 6743u;
  bool silver = (id & 1u) == 0u;
  float side = silver ? 1. : -1.;
  vec3 r = dice(i), s = dice(i+3u), j = dice(i+6u);
  float chip = pow(s.x,23.), loose = pow(s.z,9.);
  float speed = .5 + floor(64.*s.y)/64.;
  float diameter = .93 + 1.03*s.x + 2.94*chip;
  float streak = pow(hash(i+9u),6.)*(1.1+1.6*s.x);
  float light = .25 + .83*r.z*r.z + .39*chip;
  float lag;
  vec2 p, dir;
  float z;
  if (gl_VertexID < (uTile ? 8192 : 65536)) {
    // Shedding from the two bases. The far tip of each wake follows the
    // previous orientation for longer than the grains at its root.
    float t = fract(r.x + uClock*speed*2.);
    float along = t*(.68+.32*t);
    float a = 1.91 - along*(.72+.82*uTail);
    float fan = (.072 + .13*loose + .095*uSpray)*(.78+along);
    float height = .895 - .28*pow(1.-t,4.)*r.y;
    p = vec2(1.87*cos(a),height*sin(a));
    z = (j.z-.5)*.34;
    p += (j.xy-.5)*fan + (r.y-.5)*vec2(.29,.13)*loose;
    p.y += .02*sin(8.*a+6.283185*uClock)*uVoices;
    dir = vec2(sin(a),-.48*cos(a));
    lag = .09+.79*t;
    diameter *= .83+.16*loose;
    streak += (.6+2.7*uSpray)*r.y;
    light *= (.84+.87*loose)*(1.-smoothstep(.35,1.,t));
  } else {
    // Four triangular faces, some grains inside the square section, and
    // a narrow concentration on the leading ridge and the outer edges.
    float face = r.y < .5 ? 1. : -1.;
    float front = hash(i+10u) < .11 ? -1. : 1.;
    float edge = hash(i+11u);
    float a = abs(2.*r.y-1.);
    if (edge < .045) a *= .035;
    float h = sqrt(fract(r.x-uClock*speed));
    if (edge > .945) h = .966+.034*h;
    vec2 q = spin(uRoll+.027*side)*vec2(front*(1.-a),face*a);
    q *= .96*(1.-.68*pow(hash(i+12u),10.));

    // Perspective along the pyramid axis, pitched away from the eye.
    z = -.83+.822*q.x;
    h /= 1.-.675*z*(1.-h);
    z *= h;
    float shed = loose*loose*(.022+.053*uVoices+.089*uSpray);
    p = vec2(-1.2-.569*q.x,q.y)*h;
    p += (j.xy-.5)*(.004+.023*loose+shed)*(.18+h);
    p.x -= uGap;
    p = spin(-uPitch)*p;
    dir = p;
    lag = pow(hash(i+13u),6.)*h*(.6+.37*loose);
    float ridge = 1.-smoothstep(0.,.10,a);
    float key = face*side > 0. ? 1.46-.48*a : .119+.14*a;
    key += .67*ridge + .57*smoothstep(.966,1.,h) + .33*smoothstep(.9,1.,a);
    light *= front > 0. ? key : .13;
    diameter *= 1.-.26*loose;
    streak += 2.8*uSpray*loose;
  }

  // Pull back at the crossing. The near body and its grains pass on
  // this side of the centre plane, the other body recedes behind them.
  float angle = 3.14159265*(uTurn-lag*uLag);
  float pass = sin(angle), arc = abs(pass);
  mat2 rot = spin(angle);
  p.y += .112*uTravel*arc;
  p = side*(rot*p);
  dir = side*(rot*dir);
  float w = 1.-.675*z + 1.11*arc + .21*uTravel*(arc-side*pass);
  float fit = min(uRes.y,uRes.x/1.778);
  gl_Position = vec4(p*fit/uRes,-.16*z,w);

  float scale = fit/(941.*sqrt(w));
  float thick = diameter*scale, tail = streak*scale;
  if (uTile) { thick = max(.88,2.25*thick); tail *= 1.6; }
  vSize = min(56.,ceil(1.42*thick+tail+1.46));
  gl_PointSize = vSize;
  vGrain = vec4(dir/max(length(dir),.001),.5*thick,.5*tail);
  vec3 metal = silver ? vec3(.84,.89,1.) : vec3(1.37,.005,.014);
  float glint = chip*(silver ? .89 : .52*smoothstep(.3,1.2,light));
  vLight = vec4(mix(metal,vec3(1.),glint),light*min(1.,thick*1.26));
}
