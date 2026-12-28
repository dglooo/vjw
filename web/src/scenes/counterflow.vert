
// ПРОТИВОТОК · VeeJay Wizard. All positions are relative to the impact point.
uniform int uPart;
uniform vec2 uRes;
uniform bool uTile;
uniform float uUp, uDown, uOut, uPlane, uPressure, uReese;
uniform vec4 uShots[8];
out vec4 vLight, vGrain;
out float vSize;

const float eye = .196, tilt = .115;
const vec3 silver = vec3(.81,.855,1.);
const vec3 purple = vec3(.49,.035,1.);
const vec3 ice = vec3(.94,.89,1.);
vec3 dice(uint i) { return vec3(hash(i),hash(i+1u),hash(i+2u)); }
float speed(float seed) { return .5+floor(seed*128.)/128.; }

void main() {
  uint id = uint(gl_VertexID);
  uint i = id*31u + 74579u*uint(uPart) + 5u;
  vec3 r = dice(i), s = dice(i+3u), j = dice(i+6u);
  float side = (id & 1u) == 0u ? -1. : 1.;
  float plane = uPlane, light = .34 + .62*r.z*r.z;
  float diameter = .85 + .76*s.x + 2.85*pow(s.x,29.);
  float trail = pow(s.y,7.)*(1.2 + 3.*s.x);
  float loose = pow(s.z,12.);
  vec3 p, tint;
  vec2 dir;
  if (uPart < 2) {
    bool top = uPart == 0;
    bool rain = top && (id & 1u) == 0u;
    float signY = top ? 1. : -1.;
    float height = 1.+signY*.14;
    uint lane = rain ? (id/2u)%601u : id%1297u;
    vec3 line = dice(lane*53u+13513u);
    side = line.x < .5 ? -1. : 1.;
    float phase = fract(r.x-(top ? uDown : uUp)*speed(.82*line.z+.18*r.y));
    float a = line.y;
    float front = line.z < (top ? .76 : .86) ? 1. : -1.;
    vec2 q;
    if (rain) {
      // A column ends where its vertical ray leaves the square section.
      q = vec2(side,2.*line.z-1.)*1.09;
      a = 1.-sqrt(1.-a);
    } else {
      // Four actual faces, with a minority of grains shed from the ribs and into the volume.
      if (top && (line.x < .055 || line.x > .945)) a = .94+.06*a;
      if (!top && (line.x < .026 || line.x > .974)) a *= .013;
      if (!top && abs(line.x-.5) < .04) a = .94+.06*a;
      q = top ? vec2(side*a,front)*1.09 : vec2(side*a,front*(1.-a))*1.93;
      if (top && line.x > .42 && line.x < .58) q = vec2(side,2.*a-1.)*1.09;
      q *= 1.-.64*pow(hash(i+10u),8.);
      if (!top) q.x += (.058*uReese-.011)*q.y;
    }
    // Invert the projection for uniform projected area. Only the apex moves on a kick.
    float reach = height*(rain ? a : sqrt(phase));
    float h = reach/(1.+q.y*(tilt*signY+reach*eye));
    p.xz = h*q;
    if (rain) {
      float ceiling = height*(1.-eye*p.z)-tilt*p.z;
      h = mix(h-.04*r.y,ceiling,phase);
      light *= .33 + 1.14*hash(lane+4372u);
      trail += .8 + 3.8*r.y*r.y;
    } else {
      float rib = 1.-smoothstep(.0,.105,top ? 1.-a : min(1.-a,a));
      float key = top ? .98 : (side < 0. ? 1.49 : .86);
      light *= (key + .82*rib)*(.76+.45*line.y);
      if (!top) trail += .55 + 2.45*r.y*r.y;
      if (front < 0.) light *= .46;
    }
    p.y = signY*h;
    float fuzz = rain ? .0017+.029*loose : (top ? .012+.052*loose : .018+.19*loose);
    p += (j-.5)*fuzz*(.8+.6*h);
    p.y = (p.y+tilt*p.z)*(1.-signY*plane)/height-tilt*p.z;
    dir = rain ? vec2(0.,-1.) : -vec2(p.x,p.y+tilt*p.z);
    tint = top ? silver : mix(purple,vec3(.68,.24,1.),r.z*r.z);
  } else {
    float lens = pow(hash(i+11u),960.);
    tint = mix(vec3(.53,.13,1.),ice,pow(r.z,3.));
    if (uPart == 2) {
      float span = .49 + 1.78*uPressure;
      float t = fract(r.x+uOut*speed(r.y));
      // Thin jets buried in a wider spray. A few roll back into small, asymmetric eddies.
      vec3 jet = dice((id%83u)*23u+98117u);
      float turn = 6.283185*(jet.z+uOut*.25);
      float slope = (jet.y-.4)*(.13+.31*jet.x) + .047*sin(turn);
      float x = t*span;
      p = vec3(side*x, x*slope, x*(jet.z-.5)*.97);
      if (jet.x > .90) {
        uint curl = (id/2u)%3u;
        vec3 center = dice(655u+curl*5u+(id&1u)*37u);
        float drift = sin(6.283185*(center.y+uOut*.25));
        float reach = min(1.,t*3.), roll = max(0.,1.5*t-.5);
        float angle = roll*(6.8+drift) - 1.96;
        float width = (.029+.041*center.y)*span;
        float rad = width*(1.-.71*roll);
        p.x = side*(span*(.11+.146*float(curl)+.07*center.x+.022*drift)+rad*cos(angle));
        p.y = span*(.011+.009*float(curl)+.014*center.z)+width*.61+rad*sin(angle)*.74;
        p.z = (center.x-.5)*.19;
        p = p*reach+(j-.5)*(.015+.083*loose);
      } else {
        p.y += .018*sin(turn+19.*x)*(1.+uReese)*smoothstep(0.,.17,x);
        p.y += x*(j.y-.5)*(.028+.41*loose);
        p += (j-.5)*(.023+.032*x);
      }
      trail += .73+2.18*s.y*s.y;
      light *= (1.-smoothstep(.66,1.,t))*(1.07+.53*jet.y);
    } else {
      int slot = gl_VertexID & 7;
      vec4 shot = uShots[slot];
      float age = shot.x;
      if (age >= 1. || shot.y == 0.) {
        gl_Position = vec4(2.,2.,0.,1.);
        gl_PointSize = 1.;
        vLight = vGrain = vec4(0.);
        vSize = 1.;
        return;
      }
      plane = shot.z;
      bool hats = slot >= 4;
      side = (id & 8u) == 0u ? -1. : 1.;
      float flight = age*(2.-age)*(.56+.72*shot.y)*(.69+.65*shot.w);
      float reach = hats ? .17+.73*r.x : .64+1.7*r.x;
      float rise = (r.y-.44)*(hats ? .82 : .54);
      p = vec3(side*reach,rise,(j.z-.5)*1.67)*flight;
      p += (j-.5)*(.085+.18*age);
      p.y -= age*age*.13;
      light *= smoothstep(0.,.07,age)*(1.-smoothstep(.33,1.,age));
      diameter *= hats ? .73 : 1.27;
      if (hats) tint = ice;
    }
    p.z += 1.21*lens;
    diameter += lens*2.52;
    trail += lens*13. + 2.2*pow(r.z,7.);
    light *= 1.+1.86*lens;
    dir = vec2(p.x,p.y+tilt*p.z);
  }

  float w = 1.-eye*p.z;
  float scale = uRes.y/(941.*w);
  float thick = diameter*scale, tail = trail*scale;
  if (uTile) { thick = max(.8,2.25*thick); tail *= 1.6; }
  vSize = min(55.,ceil(1.38*thick+tail+1.45));
  gl_PointSize = vSize;
  vGrain = vec4(dir/max(length(dir),.001),.5*thick,.5*tail);
  float glint = smoothstep(1.81,3.7,diameter);
  light *= (.74+.41*glint)*min(1.,thick*1.22);
  vLight = vec4(mix(tint,ice,.42*glint),light);
  float aspect = clamp(uRes.x/uRes.y,1.57,1.99);
  gl_Position = vec4(p.x/aspect,plane*w+p.y+tilt*p.z,.18*p.z,w);
}
