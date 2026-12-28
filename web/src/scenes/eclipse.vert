
uniform vec2 uRes;
uniform int uPart;
uniform float uSteps, uRadius, uOpen, uClock, uFlow, uBurst, uBass, uHats;
uniform vec4 uSnares;
out vec2 vUv, vLight;
const float PI = 3.14159265, TAU = 2. * PI;

// One unit is 1/1000 of the short edge. Conserve the energy of subpixel lines.
void strip(float a, float distanceOut, float offset, float width, vec2 light) {
  float h = min(uRes.x, uRes.y);
  float aa = max(1060. / h, width);
  vec2 axis = vec2(cos(a), sin(a));
  vec2 p = axis * (uRadius + distanceOut) + vec2(-axis.y, axis.x) * (offset + vUv.x * aa);
  gl_Position = vec4(p * h / (500. * uRes), 0., 1.);
  vLight = light * (width / aa);
}

void main() {
  float t = float(gl_VertexID / 2) / uSteps;
  vUv = vec2(float(gl_VertexID % 2) * 2. - 1., t);
  uint id = uint(gl_InstanceID);
  uint grain = 75391u + id * 13u;
  float x = hash(grain), y = hash(grain + 1u), z = hash(grain + 2u);
  float side = float(id % 2u);

  if (uPart == 2) {
    // A second, breaking pressure front. Its ridges propagate around the rim.
    float a = TAU * x + .047 * uClock;
    float ridges = sin(51. * a - uFlow) + .55 * sin(123. * a + 2. * uFlow);
    float scatter = (2. * y - 1.) * (1.4 + 39. * z*z*z*z);
    float wave = (358. + 13. * uBass + 8. * sin(uClock)) * (1. - exp(-6.5 * uBurst));
    float d = uOpen * wave + scatter + ridges * (1. + 4. * z*z*z);
    float arc = .17 + .83 * smoothstep(-.6, .8, sin(5. * a + .53 * uClock) + .56 * sin(17. * a));
    float light = arc * smoothstep(.25, .79, uOpen) * (.16 + .52 * z);
    strip(a, d + (t - .5) * (2. + 9. * pow(z, 11.)), 0., .5 + .6 * y, vec2(light, 0.));
    return;
  }

  if (uPart == 3) {
    // The snare pulls the red beads along the edge, never modulating their light.
    float sweep = dot(exp(-8. * uSnares), vec4(.074));
    float a = mix(1.01, PI + .83, side) + .036 * sin(1.3 * uClock + side) + sweep;
    a += (x - .5) * (.044 + .22 * y);
    float d = (z - .5) * (8. + 24. * uOpen) + 3. * sin(3. * uFlow + x * TAU);
    float len = 2.8 + 22. * pow(hash(grain + 3u), 5.) * (.27 + .73 * uOpen);
    strip(a, d + (t - .5) * len, 0., .52 + .86 * z, vec2(0., .64 + .48 * x));
    return;
  }

  // Each spray includes a long solid spine, finer splinters and free grit.
  uint site = id % 384u;
  uint root = 31u * site;
  float seed = hash(root + 1u), phase = TAU * hash(root + 2u);
  float beat = sin(phase + (1.8 + seed) * uFlow);
  bool jet = site < 64u;
  float angle, reach, gauge, heat;
  if (jet) {
    uint lane = site / 2u;
    float opening = (hash(root + 3u) - .5) * .5 + .024 * beat;
    if (lane == 0u) opening = -.037;
    if (lane == 1u) opening = .108 + .012 * beat;
    angle = PI * side + .46 + opening + .033 * sin(.9 * uClock + 1.4 * side);
    reach = lane < 2u ? 1080. : 188. + 490. * seed + 107. * beat;
    gauge = lane == 0u ? 14. : lane == 1u ? 6.1 : .65 + 3.5 * seed*seed;
    heat = lane < 2u ? 2.6 : .6 + .9 * seed;
    reach *= .016 + .984 * uOpen;
    gauge *= .08 + .92 * uOpen;
    heat *= uOpen;
  } else {
    angle = TAU * hash(root + 3u) + .042 * sin(.7 * uClock + phase) + .026 * uFlow;
    reach = (16. + 86. * seed*seed + 69. * pow(seed, 7.)) * (.85 + .25 * beat);
    reach *= (.23 + .77 * uOpen) * (1. + .12 * uHats);
    gauge = (.58 + 2.9 * seed*seed) * (.58 + .42 * uOpen);
    heat = .44 + .47 * seed;
  }

  if (uPart == 0) {
    // Torn angular tongues at the root straighten into long photographic blades.
    vUv.y = .14 + .86 * t;
    float edge = hash(root * 128u + uint(gl_VertexID / 2)) - .5;
    float ripple = sin(phase - 17. * t + 3. * uFlow) + .42 * sin(43. * t + phase - 4. * uFlow);
    float bend = (ripple + 2. * edge) * (jet ? 4.3 : 2.6) * (.2 + .8 * uOpen);
    float w = gauge * (1.12 - .68 * t + .32 * ripple + .39 * edge);
    if (jet) bend *= 1. - smoothstep(.12, .6, t);
    strip(angle, t * reach, bend, max(.15, w), vec2(heat * (1. + .67 * edge), 0.));
    return;
  }

  float life = fract(y + uFlow * (.24 + .46 * hash(grain + 3u)));
  float drift = hash(grain + 4u) - .5;
  float travel = life * (.55 + .45 * life);
  float d = travel * reach * (1. + 1.35 * z);
  float size = hash(grain + 5u);
  float len = 1.7 + 3.7 * size*size;
  float width = .48 + .99 * size*size;
  float spread = jet ? .084 : .05;
  float energy = .19 + .96 * z*z;
  if (x < (jet ? .046 : .0032)) {
    // Detached razor streaks, with a few escaping the entire frame.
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
  float a = angle + drift * spread * (1.15 - .6 * life) + .005 * sin(25. * life + phase);
  strip(a, d + t * len, 0., width, vec2(energy * fade, 0.));
}
