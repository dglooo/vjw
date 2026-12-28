
uniform vec2 uRes, uWave;
uniform int uPart;
uniform float uSteps, uRadius, uOpen, uClock, uFlow, uAge, uHit, uPunch, uBass, uHats;
uniform vec4 uSnares;
out vec2 vUv, vLight;
const float PI = 3.14159265, TAU = 2. * PI;

vec2 axis(float a) { return vec2(cos(a), sin(a)); }

// One unit is 1/1000 of the short edge. Foreground chips peel out of the tilted ring.
void ribbon(vec2 p, vec2 normal, float width, vec2 light, float zoom) {
  float h = min(uRes.x, uRes.y);
  float aa = max(1060. / h, width * zoom);
  vec2 tilt = axis(.61 * uClock + .31 * uHit);
  p *= zoom;
  p -= tilt * dot(p, tilt) * (.31 + .23 * sin(1.36 * uClock)) * uOpen / zoom;
  p += uOpen * vec2(81. * sin(1.7 * uClock), 43. * sin(2.3 * uClock));
  p += normal * (vUv.x * aa);
  gl_Position = vec4(p * h / (500. * uRes), 0., 1.);
  vLight = light * (width * zoom / aa);
}

void strip(float a, float distanceOut, float offset, float width, vec2 light) {
  vec2 dir = axis(a), n = vec2(-dir.y, dir.x);
  ribbon(dir * (uRadius + distanceOut) + n * offset, n, width, light, 1.);
}

void main() {
  float t = float(gl_VertexID / 2) / uSteps;
  vUv = vec2(float(gl_VertexID % 2) * 2. - 1., t);
  uint id = uint(gl_InstanceID);
  uint grain = 75391u + id * 13u;
  float x = hash(grain), y = hash(grain + 1u), z = hash(grain + 2u);
  uint site = id % 384u, sector = site % 16u, lane = site / 16u;

  // A sector owns both the torn surface and all the sparks originating there.
  float salt = hash(219u + sector), phase = TAU * salt;
  float fracture = .5 + .5 * sin(phase + (1.36 + salt) * uFlow);
  float centre = TAU * float(sector) / 16. + .47 * uFlow + .37 * uHit
               + .22 * sin(phase + 1.5 * uClock);
  float span = .12 + .14 * hash(199u + sector);
  float reachOut = 2.4 * uWave.x - .28 * salt;
  float kick = uWave.y * exp(-42. * reachOut * reachOut);
  float lift = uOpen * (15. + 159. * fracture * fracture + 185. * uHit * salt + 51. * kick);
  float slope = 33. * sin(phase - 1.23 * uClock);

  if (uPart == 2) {
    // Each broken arc sheds another towards the viewer. Stagger the next
    // flights by speed so that the first downbeat alone launches a full shell.
    bool flying = lane >= 11u;
    bool core = lane % 11u == 0u;
    float life = fract(uAge * (.45 + .62 * salt) + .08 * salt);
    float zoom = flying ? 1. / (1. - .89 * life) : 1.;
    float q = 2. * t - 1.;
    float a = centre + q * span + (flying ? life * (.8 - 1.6 * salt) : 0.);
    float edge = hash(grain * 128u + uint(gl_VertexID / 2)) - .5;
    float tear = sin(phase + 16. * t - 5. * uFlow) + 1.6 * edge;
    float d = uRadius + lift + q * slope + 3. * tear;
    if (!core) d += (34. + 22. * tear) * (z - .36);
    float w = core ? (12. + 4. * tear) * (flying ? .56 : 1.) : .5 + 2.3 * y;
    float glow = core ? 1.9 : .25 + .79 * x;
    if (flying) glow *= smoothstep(0., .16, life) * (1. - smoothstep(.77, 1., life));
    vec2 colour = flying && sector % 4u == 1u ? vec2(0., 1.) : vec2(1., 0.);
    ribbon(axis(a) * d, axis(a), w, uOpen * glow * colour, zoom);
    return;
  }

  if (uPart == 3) {
    // The snare steers the crimson splinters. Perspective lengthens each one.
    float sweep = dot(exp(-8. * uSnares), vec4(.074));
    float side = float(id % 2u);
    float a = mix(1.01, PI + .83, side) + .036 * sin(1.3 * uClock + side) + sweep;
    a += (x - .5) * (.044 + .22 * y);
    float d = (z - .5) * 8. + 3. * sin(3. * uFlow + x * TAU);
    float len = 2.8 + 5.94 * pow(hash(grain + 3u), 5.);
    float life = fract(y + uAge * (.57 + .54 * x));
    float zoom = 1. / (1. - .89 * life * uOpen);
    float flight = uOpen * smoothstep(0., .11, life) * (1. - smoothstep(.85, 1., life));
    a += uOpen * (phase + .24 * uClock + life * (x - .5));
    vec2 dir = axis(a), n = vec2(-dir.y, dir.x);
    len += uOpen * (11. + 56. * z*z);
    vec2 pos = dir * (uRadius + d + .32 * lift + (t - .5) * len);
    pos += n * (t - .5) * uOpen * (36. * x - 18.);
    float w = .52 + .86 * z + uOpen * (1. - t) * 5. * x;
    ribbon(pos, n, w, vec2(0., (.64 + .48 * x) * (1. - uOpen + flight)), zoom);
    return;
  }

  uint root = 31u * site;
  float seed = hash(root + 1u), sparkPhase = TAU * hash(root + 2u);
  float beat = sin(sparkPhase + (1.8 + seed) * uFlow);
  float across = hash(root + 3u) * 2. - 1.;
  bool jet = lane < 4u;
  float angle = TAU * hash(root + 3u) + .042 * sin(.7 * uClock + sparkPhase) + .026 * uFlow;
  float reach = (16. + 86. * seed*seed + 69. * pow(seed, 7.)) * (.85 + .25 * beat);
  float gauge = (.58 + 2.9 * seed*seed) * (.58 + .42 * uOpen);
  float heat = .44 + .47 * seed;
  reach *= (.23 + .77 * uOpen) * (1. + .12 * uHats);

  // The hottest fans migrate between sectors. The pressure wave bends
  // their tips while their roots remain attached to the fractured rim.
  float wind = smoothstep(-.55, 1.2, sin(2. * centre + 1.8 * uClock) + .73 * cos(3. * centre - 2.1 * uFlow) + salt - .5);
  float sweep = uOpen * (.46 * sin(phase - 2. * uClock) + .18 * uPunch + .3 * kick);
  float foot = lift + uOpen * across * slope;
  float bearing = centre + span * across;
  angle += smoothstep(0., .74, uOpen) * atan(sin(bearing - angle), cos(bearing - angle));
  if (jet) {
    angle = bearing;
    reach = uOpen * (166. + 821. * wind + 537. * uHit + 143. * uBass) * (.68 + .54 * seed + .14 * beat);
    gauge = lane == 0u ? 7. + 18. * wind : 1.4 + 5.7 * seed;
    heat = uOpen * (lane == 0u ? 2.4 : .78 + .7 * seed);
  } else {
    reach += uOpen * (222. * wind + 143. * uHit) * seed;
  }

  if (uPart == 0) {
    vUv.y = .14 + .86 * t;
    float edge = hash(root * 128u + uint(gl_VertexID / 2)) - .5;
    float ripple = sin(sparkPhase - 17. * t + 3. * uFlow) + .42 * sin(43. * t + sparkPhase - 4. * uFlow);
    float bend = (ripple + 2. * edge) * (jet ? 6.4 : 2.6) * (.2 + .8 * uOpen);
    float w = gauge * (1.12 - .68 * t + .32 * ripple + .39 * edge);
    strip(angle + sweep * t*t, foot + t * reach, bend, max(.15, w), vec2(heat * (1. + .67 * edge), 0.));
    return;
  }

  float life = fract(y + uFlow * (.24 + .46 * hash(grain + 3u)));
  float drift = hash(grain + 4u) - .5;
  float travel = life * (.55 + .45 * life);
  float d = travel * reach * (1. + 1.35 * z);
  float size = hash(grain + 5u);
  float len = 1.7 + 3.7 * size*size;
  float width = .48 + .99 * size*size;
  float spread = jet ? .125 : .05;
  float energy = .19 + .96 * z*z;
  if (x < (jet ? .046 : .0032)) {
    len = (43. + 506. * size*size) * (.04 + .96 * uOpen);
    width = .57 + .81 * z;
    d += uOpen * 330. * travel;
    energy = .76 + .94 * size;
    spread *= 2.8;
  } else if (x < (jet ? .38 : .1)) {
    len += (.17 + .83 * uOpen) * (jet ? 144. : 29.) * size*size;
    width *= .78;
    energy *= 1.2;
  }
  float fade = smoothstep(0., .11, life) * (1. - smoothstep(.75, 1., life));
  fade *= jet ? uOpen : .24 + .76 * uOpen;
  float a = angle + drift * spread * (1.15 - .6 * life) + .005 * sin(25. * life + sparkPhase);
  strip(a + sweep * travel * travel, foot + d + t * len, 0., width, vec2(energy * fade, 0.));
}
