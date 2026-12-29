
// ТИСКИ · VeeJay Wizard. Four square sections viewed corner-on.
uniform vec2 uRes, uGap, uClock, uRelief, uDebris;
uniform bool uTile;
out vec4 vMetal, vCut;
out float vSize;

vec3 dice(uint i) { return vec3(hash(i), hash(i+1u), hash(i+2u)); }

void main() {
  uint id = uint(gl_VertexID);
  bool lime = id%10u < 6u;
  float signAxis = (id & 1u) == 0u ? -1. : 1.;
  uint i = id*23u + 87061u;
  vec3 r = dice(i), s = dice(i+3u), j = dice(i+6u);
  float face = r.y < .5 ? -1. : 1.;
  float back = s.x < .16 ? -1. : 1.;
  float gap = lime ? uGap.x : uGap.y;
  float aspect = clamp(uRes.x/uRes.y, 1.57, 1.99);
  float clock = lime ? uClock.x : uClock.y;
  float speed = .625 + floor(48.*j.z)/64.;
  float t = fract(r.x - clock*speed);
  float h = t * (lime ? aspect+.15 : 1.18);
  float a = abs(2.*r.y-1.);

  // The narrow end is chamfered. A shallow V cut leaves a diamond at full bite.
  float neck = min(.74*gap, lime ? .036 : .052);
  float radius = neck + .015*smoothstep(0.,.054,h) + h*(lime ? .432 : .912);
  float bevel = (1.-smoothstep(.04,.095,gap)) * neck*(1.-a);
  float axial = gap + h + max(0.,bevel-.7*h);

  // Let some grains tumble through the core, others peel off along the arrises.
  vec2 q = vec2(face*a,back*(1.-a)) * radius;
  q *= 1.-.76*pow(hash(i+9u),9.);
  float loose = pow(j.x,9.);
  float shed = loose * (.15+.26*uDebris.y+.19*uDebris.x);
  q.x += face*radius*shed*(.23+.77*a);
  q += (j.yz-.5)*(.006+.032*radius);
  float twist = (lime ? uRelief.x : -uRelief.y) * (.055+.085*sin(8.*h+6.283185*clock));
  float co = cos(twist), si = sin(twist);
  q = mat2(co,si,-si,co)*q;

  vec3 p = vec3(signAxis*axial,q);
  if (!lime) p.xy = p.yx;
  float w = 1.-.235*p.z;
  gl_Position = vec4(p.x/aspect,p.y,-.3*p.z,w);

  // Fixed raking light. Drums displace the metal without pulsing its emission.
  float edge = smoothstep(.61,.97,a);
  float key;
  if (lime) {
    key = face > 0. ? 1.13-.27*edge : .24+.53*a;
  } else {
    key = face > 0. ? .91-.19*edge : .25+.49*a;
    key += .37*exp(-46.*(a-.58)*(a-.58));
  }
  key += .29*(1.-smoothstep(0.,.23,t))+.12*loose;
  float shine = .33+.89*r.z+.91*pow(r.z,5.);
  vec3 tint = lime ? vec3(.918,1.,.012) : vec3(.87,.922,1.);
  vMetal = vec4(tint*key*shine,back > 0. ? .96 : .53);

  // Projected grain area grows with the width of the face.
  float diameter = (5.2+5.9*s.y)*sqrt(.115+.91*t)*(1.-.53*loose)*uRes.y/(941.*w);
  if (uTile) diameter = max(.95,diameter*2.45);
  vSize = min(48.,ceil(diameter+1.));
  gl_PointSize = vSize;
  vec2 axis = normalize(p.xy + vec2(s.z-.5,j.y-.5)*(.035+.78*h));
  vCut = vec4(axis,vSize/max(.5,diameter),1.04+.64*s.z);
}
