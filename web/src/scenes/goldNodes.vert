
// Each strip follows a pair of cubic nodal lines, in membrane units.
// Coincident ends pinch to threads. Separated ends share an adjoining fan.
uniform vec2 uRes;
uniform float uClock, uFlow, uSwell, uGlint, uOpen, uLift, uResonance;
uniform float uModes[32];
uniform vec4 uStrokes;
uniform vec3 uBand;
uniform bool uTile;
out vec4 vChip;
out vec3 vFacet;

vec2 ribbon(float t, float weave, vec4 a, vec4 b, vec4 c, vec4 d) {
  float h = 1.-t;
  vec4 p = a*(h*h*h) + 3.*t*h*(h*b + t*c) + d*(t*t*t);
  return mix(p.xy, p.zw, weave);
}

vec2 field(float k, float t, float w) {
  const vec4 x = vec4(582,0,582,0);
  const vec4 y = vec4(4,410,4,410);
  const vec4 bend = vec4(132,88,288,179);
  if (k < 15.) return ribbon(t,w,x,vec4(373,13,270,13),vec4(210,33,96,111),bend);
  if (k < 26.) return ribbon(t,w,bend,vec4(56,141,123,113),vec4(17,219,28,196),y);

  // The four pinched corners of the side lozenge.
  const vec4 a = vec4(582,0,572,60);
  const vec4 b = vec4(288,179,437,159);
  const vec4 c = vec4(555,361,554,259);
  const vec4 d = vec4(763,182,690,156);
  if (k < 34.) return ribbon(t,w,a,vec4(570,56,531,60),vec4(399,192,437,120),b);
  if (k < 42.) return ribbon(t,w,b,vec4(418,158,437,204),vec4(550,235,523,259),c);
  if (k < 50.) return ribbon(t,w,c,vec4(553,261,605,259),vec4(688,183,690,202),d);
  if (k < 58.) return ribbon(t,w,d,vec4(715,177,690,122),vec4(583,70,605,60),a);

  // Egg-shaped loops that cross the top and run beyond the crop.
  const vec4 e = vec4(555,361,555,361);
  const vec4 f = vec4(288,179,288,179);
  const vec4 g = vec4(250,275,267,230);
  const vec4 h = vec4(169,322,124,308);
  const vec4 j = vec4(332,443,322,445);
  if (k < 65.) return ribbon(t,w,e,vec4(410,366,408,381),vec4(340,267,314,299),g);
  if (k < 68.) return ribbon(t,w,g,vec4(266,259,273,214),vec4(269,220,275,186),f);
  if (k < 71.) return ribbon(t,w,g,vec4(213,275,238,264),vec4(161,286,178,282),h);
  if (k < 76.) return ribbon(t,w,h,vec4(159,371,85,341),vec4(50,363,32,344),y);
  if (k < 81.) return ribbon(t,w,e,vec4(428,367,415,368),vec4(416,442,443,445),j);
  if (k < 86.) return ribbon(t,w,j,vec4(252,439,210,450),vec4(170,356,204,321),h);

  const vec4 outer = vec4(763,182,763,182);
  if (k < 94.) return ribbon(t,w,x,vec4(740,6,812,-8),vec4(781,64,790,81),vec4(1010,211,1010,181));
  if (k < 99.) return ribbon(t,w,outer,vec4(854,200,891,183),vec4(893,243,850,251),vec4(1010,302,1010,288));
  if (k < 107.) return ribbon(t,w,e,vec4(715,314,746,325),vec4(812,431,739,377),vec4(1010,512,1010,493));
  if (k < 110.) return ribbon(t,w,vec4(715,353,753,370),vec4(736,297,731,296),vec4(873,290,885,311),vec4(1010,197,1010,186));
  if (k < 113.) return ribbon(t,w,e,vec4(600,417,608,439),vec4(620,493,653,439),vec4(741,581,750,581));
  if (k < 116.) return ribbon(t,w,vec4(415,411,427,379),vec4(413,455,424,446),vec4(419,477,451,479),vec4(331,580,351,584));
  if (k < 118.) return ribbon(t,w,y,vec4(2,456,24,487),vec4(2,507,3,530),vec4(0,582,0,582));
  return ribbon(t,w,y,vec4(52,401,64,390),vec4(40,461,60,461),vec4(191,582,212,582));
}

float note(float x) {
  float u = clamp(x,0.,30.999);
  int i = int(u);
  return mix(uModes[i],uModes[i+1],smoothstep(0.,1.,fract(u)));
}

// A kick propagates radially.
vec2 vibration(vec2 p, float time, out float lift) {
  vec2 q = p*vec2(.85,1.06);
  float r = length(q);
  vec4 ds = (r - 105.)*.010 - uStrokes*14.;
  float front = dot(exp(-ds*ds),vec4(1.));
  lift = front;
  vec2 axis = p / max(length(p),1.);
  vec2 standing = sin(.009*q + vec2(.2,0)) * cos(.006*q.yx);
  vec2 fine = vec2(note(r*.035),note(abs(q.x)*.025+abs(q.y)*.029));
  vec2 pulse = 28.*uSwell*standing + 19.*fine*sin(.016*q.yx + time);
  return 22.*front*axis + uResonance*pulse
    + vec2(12.,9.)*sin(.006*q.yx-.64*time)*sin(.007*q+time);
}

void main() {
  uint i = uint(gl_VertexID)*29u + 13u;
  float phase = 6.283185*hash(i);
  float time = uFlow*2.7;
  float roll = uClock*(.81 + hash(i+1u)) + phase;
  float t = hash(i+2u) + .016*sin(roll) + .012*sin(.7*time + phase);
  t = 1.-abs(1.-abs(t));
  float w = hash(i+3u);
  w = mix(w,smoothstep(0.,1.,w),.76);
  float strand = hash(i+4u);
  if (strand < .24) {
    w = .5 + .49*cos(3.14159*w);
  } else if (strand < .34) {
    w = .14 + .07*sin(10.*t + time) + .06*w;
  }

  float k = float(gl_VertexID)/(uTile ? 160. : 1280.);
  vec2 quadrant = vec2((i&1u)==0u ? -1. : 1.,(i&2u)==0u ? -1.055 : 1.);
  vec2 p = field(k,t,w)*quadrant;
  // On admission the grains cross the membrane in flight and settle into
  // the crossing arcs of a 3:4 standing wave. A reversal retraces the flight.
  float a = 6.283185*hash(i+5u) + .044*time + .016*sin(roll);
  float b = w-.5;
  vec2 other = vec2(934.*cos(3.*a),439.*sin(4.*a));
  other += b*vec2(97.*sin(5.*a),115.*cos(6.*a));
  other.y += 38.*sin(7.*a+.8*time);
  float hop = 4.*uOpen*(1.-uOpen);
  p = mix(p,other,smoothstep(.13,.87,uOpen));
  // Pick the optical depth before applying any percussion displacement.
  float far = smoothstep(.0,870.,p.x);
  float zone = abs(p.y)*.00214 + abs(p.x)*.00036;
  float impact;
  p += vibration(p,time,impact);
  float chance = hash(i+6u);
  float wind = uLift * far * (.83+.58*uGlint);
  float loose = pow(chance,3.9);
  vec2 dust = vec2(hash(i+7u),hash(i+8u))-.5;
  vec2 jitter = vec2(hash(i+9u),hash(i+10u))-.5;
  p += (dust+jitter)*(7.4+23.*pow(chance,11.)+5.*impact);
  p += hop * (478.*dust + 136.*sin(phase+uOpen*vec2(8.,5.)));
  p += loose * (impact * 38. + wind*175.) * (dust + .45*vec2(sin(roll),cos(roll)));
  p += vec2(-3.,10.);

  // An oblique focus plane, a few large chips near the lens and distant grit.
  float chip = hash(i+11u);
  float nearChip = (far+.55*hop)*pow(chance,240.)*chip;
  float blur = .12 + 2.35*smoothstep(.59,1.34,zone) + nearChip*(1.4 + 17.*hash(i+12u));
  float diameter = 1.40 + 2.06*chip*chip + 16.*nearChip + .45*hop;
  float scale = uRes.y/941.;
  float focus = diameter*scale;
  if (uTile) focus = max(.95,2.7*focus);
  float size = max(2.,focus + 2.*blur*scale + 1.45);
  float softness = (1.12 + 2.*blur*scale)/size;
  float face = .5+.5*sin(roll*.77+phase);
  float crest = smoothstep(.24,.48,abs(b));
  vChip = vec4((focus+blur*scale)/size,softness,.74+.46*hash(i+13u),face);
  float light = (.38+.56*hash(i+14u)+.29*crest)*(1.045-.20*far);
  vFacet = vec3(light,2.*phase+.4*roll,nearChip);
  // Snare is a shear only. All grains in each column move by the same amount.
  float z = p.x*.006 - uBand.z*(4.5 - 9.*uBand.y);
  p.y += 22.*exp(-z*z)*smoothstep(0.,.12,uBand.y);
  float aspect = sqrt(uRes.x/uRes.y*.5625);
  vec2 extents = vec2(836.*clamp(aspect,.74,1.11),470.*clamp(1./aspect,.94,1.13));
  gl_Position = vec4(p/extents,0.,1.);
  gl_PointSize = size;
}
