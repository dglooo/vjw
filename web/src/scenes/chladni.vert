
// РЕЗОНАНС · original VeeJay Wizard plate modes and suspended sand.
uniform vec2 uRes, uWave;
uniform vec4 uSnares;
uniform float uOpen, uClock, uFlow, uBass, uPunch, uHats, uForce;
uniform bool uTile;
out vec4 vSand;
out vec3 vLens;

const float PI = 3.14159265;
float sq(float x) { return x*x; }
vec3 dice(uint i) { return vec3(hash(i), hash(i+1u), hash(i+2u)); }

void main() {
  uint i = uint(gl_VertexID)*19u + 4763u;
  vec3 r = dice(i), s = dice(i+3u), j = dice(i+6u), k = dice(i+9u);
  float t = uClock, side = s.x < .5 ? -1. : 1.;
  // Neighbouring invocations follow the same arc, sheet or jet.
  uint group = (uint(gl_VertexID)/128u)%16u;
  bool jet = group == 0u;
  bool sail = group >= 1u && group <= 4u;
  bool inner = group >= 5u && group <= 7u;
  // cos(pi*x) - cos(pi*z) = -2 sin(pi*A) sin(pi*B), A,B the two
  // diagonals of the square. The exact zero lines cross at integer nodes.
  float z = -1.91 + 11.6*sq(r.x);
  float rows = 1. + floor((z+2.)*.33);
  float lane = floor(r.y*(2.*rows+1.))-rows;
  float x = side*z + 2.*(lane-round(.5*side*z));
  float rise = 0., crest = 0., scale = 1., weight = 1.;
  if (inner) {
    // Trace both arcs of an equal-amplitude contour inside each diamond.
    float cx = round(x), cz = round(z);
    cx += mod(cx+cz,2.) == 0. ? side : 0.;
    float mode = .197 + .047*sin(t*.65+cx+cz) + .067*uBass;
    float corner = asin(sqrt(mode))/PI;
    float a = (2.*s.z-1.)*(.5-corner);
    float b = side*(.5-asin(mode/cos(PI*a))/PI);
    vec2 ab = s.y < .5 ? vec2(a,b) : vec2(b,a);
    x = cx + ab.x + ab.y;
    z = cz + ab.x - ab.y;
    scale = .91;
    weight = .92;
  }
  float loose = sq(sq(j.x));
  if (jet) {
    x = z = .27;
    side = 1.;
  }
  if (sail) {
    // The front ridges and two more distant intersections shed sheets.
    // Fold the lip toward the lens. Loose grains keep climbing past it.
    bool back = s.y < .38;
    bool left = s.y < .15;
    if (back) side = 1.;
    float peak = left ? .41 : back ? 1.94 : side < 0. ? 1.03 : .66;
    peak += .10*sin(t*1.6+2.*side)+.06*uBass;
    float h = left ? .74 : back ? .85 : side < 0. ? 1.12 : 1.01;
    float dist = (r.x-1.)*1.39 + .19*k.y;
    bool rim = r.z < .29;
    float curl = exp(dist*(back ? 2.52 : 2.26));
    float age = fract(r.y+(.3+.13*j.z)*uFlow);
    float climb = 1.-(rim ? .02 : 1.)*sq(2.*age-1.);
    crest = smoothstep(.86,1.,climb);
    rise = curl*h*uOpen*(.93+.11*uBass+.08*sin(2.*t+side)+.06*uPunch);
    z = peak+dist;
    x = side*z-(back ? 2. : 0.);
    float bend = back ? .32 : .24;
    x += side*(bend-.43*sin(PI*climb)+.056*sin(4.*z-t))*rise*climb;
    x += (k.x-.5)*rise*(.016+loose*.43);
    if (back && !left) x += .24*rise*climb;
    z -= .33*rise*sq(climb);
    rise *= climb*(1.+.32*loose);
    weight = (.32+.68*uOpen)*(1.-smoothstep(.012,.19,dist));
  }
  float bend = .056*sin(t*.46)+.096*uBass;
  vec2 p = vec2(x,z)+vec2(.015+bend,-.034)*sin(PI*vec2(z,x))*cos(PI*vec2(x,z));
  p *= vec2(.95+.033*sin(.56*t),.97+.046*cos(.47*t));
  float phase = 6.28318*k.z;
  float ring = length(p)-5.5*uWave.x;
  float ripple = uWave.y*exp(-17.*sq(ring)) * cos(8.*ring);
  float heat = .18+.44*uHats*uForce+abs(uPunch)+abs(ripple);
  float shake = loose*heat*sin((13.+11.*k.z)*t+phase);
  float width = inner ? .72 : sail ? .48 : 1.;
  float grain = (j.y-.5)*(.046+.52*loose)*width;
  p += vec2(grain, -.83*grain*side)+vec2(.014,.021)*shake;
  float heap = exp(-19.*abs(grain)) * (.026+.026*s.y)*width;
  float y = heap + loose*(.012+.073*sq(k.x)) + .114*max(0.,shake);
  y += .038*ripple + .013*uPunch*(1.-loose);
  if (sail) {
    y += rise + .043*grain + .039*uOpen*shake;
    p.x -= .65*grain;
  }
  if (jet) {
    float hit = uSnares[int(s.y*4.)%4];
    float flight = hit - .18*r.x;
    float wave = smoothstep(0.,.05,flight)*(1.-smoothstep(.51,.64,flight));
    float burst = s.z < .57 ? 0. : wave*uForce;
    float age = mix(fract(r.y+uFlow*(.52+.124*j.z)),clamp(flight*1.72,0.,1.),wave);
    float speed = (.86+.34*s.z)*(.1+.9*uOpen+.25*burst);
    vec3 scatter = (k-.5)*(.19+1.11*loose);
    float run = speed*age;
    p += run*(vec2(1.84,-.52)+scatter.xz);
    y += run*(2.10-.7*age + .18*sin(1.6*t)+scatter.y);
    scale = 1.0 + 2.1*pow(j.x,28.);
    weight = max(uOpen, burst)*(1.-smoothstep(.79,1.,age));
  }

  // Grazing lens, focused just beyond the first junction.
  float pan = .044*sin(.37*t);
  p = mat2(cos(pan),sin(pan),-sin(pan),cos(pan))*p;
  float depth = max(.55,3.5+.95*p.y-.307*y);
  vec2 projected = vec2(p.x+.073+.093*sin(.32*t),.307*p.y+.95*y-.207)*1.43;
  gl_Position = vec4(2.*projected*vec2(uRes.y/uRes.x,1.),0.,depth);
  float dof = abs(3.69/depth-1.);
  float blur = min(13.,max(0.,dof-.10)*16.);
  float radius = scale*(sail || jet ? 1.22+2.86*sq(k.x) : 2.02+2.89*sq(k.x))*3.5/depth;
  float diameter = sqrt(sq(radius)+sq(blur));
  float pixels = diameter*uRes.y/1080.;
  gl_PointSize = clamp(pixels+1.,1.5,36.);
  float fade = 1.-smoothstep(4.8,11.,depth);
  float focus = radius/diameter;
  float key = (.65+.49*k.y + .21*crest-.17*loose)*(.79+.21*fade);
  float coverage = sq(pixels/gl_PointSize);
  vSand = vec4(key, .96*weight*fade*mix(focus,sq(focus),.64)*(uTile ? .34 : sqrt(coverage)), focus, k.z);
  vLens = vec3(cos(phase),sin(phase),gl_PointSize);
}
