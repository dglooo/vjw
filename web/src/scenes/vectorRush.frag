#version 300 es
// VECTOR RUSH · VeeJay Wizard. Original study of the LED wall in IMG_8714.
precision highp float;
uniform vec2 uRes;
uniform vec4 uRail, uFlare;
uniform float uTravel, uGust, uSpray, uRest, uWall, uRush, uPink, uDensity;
out vec4 outColor;
// STAGE_CHEVRON

vec3 hash(vec2 p) {
  vec3 q = fract(p.xyx * vec3(.1031, .1030, .0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.xxy + q.yzz) * q.zyx);
}

// A bent ray carries a string of chipped slivers. Each has a bright leading
// edge, a slant cut through the foil, and a coloured wake towards the source.
vec3 stream(float angle, float depth, float radius, float lanes,
            float rate, float spacing, float phase, float bend) {
  float lane = (angle + bend) * (lanes / 6.2831853);
  float id = mod(floor(lane), lanes);
  vec3 drift = hash(vec2(id, phase));
  float along = (depth - rate * uTravel * (.86 + .28 * drift.x)) * spacing + drift.y;
  vec3 seed = hash(vec2(id + phase, mod(floor(along), 4096.)));
  float x = fract(lane) - .5;
  float y = fract(along) - .5;
  float width = .094 + .23 * seed.x;
  float reach = .12 + .32 * drift.z;
  x += .24 * (seed.z - .5) + y * (seed.y - .5) * .32;
  y += x * (seed.z - .5) * .46;
  float aa = clamp(.105 * lanes / radius, .019, .35);
  float side = abs(x) + .23 * abs(y) - width;
  float tip = y - reach + .38 * max(0., x);
  float d = max(side, max(tip, -reach - y));
  float face = 1. - smoothstep(-aa, aa, d);
  float chip = abs(y + .56 * x + .14 * (seed.x - .5));
  face *= .21 + .79 * smoothstep(.012, .032 + .3 * aa, chip);
  float lip = 1. - smoothstep(.008, .056 + aa, abs(tip + .035));
  float shine = face * (.32 + .86 * seed.y + .53 * y + 1.25 * lip);
  float glow = exp2(-11. * max(0., d)) * (1. + .8 * y);
  float group = sin(11. * angle + phase + 1.8 * depth + uGust);
  float alive = smoothstep(seed.z - .08, seed.z + .08,
                           uDensity * (.46 + .24 * group + .23 * uRush));
  return vec3(shine, face * (lip + .4 * seed.x), glow) * alive * (.36 + .94 * drift.x);
}

void main() {
  vec2 uv = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uRes;
  float slit = stageChevron(uv, uRes, 1.);
  vec3 rail = uRail.rgb * uRail.a;
  float rim = abs(slit) / max(.6, uRes.y / 648.);
  float wire = 1. - smoothstep(1.05, 2., rim);
  vec3 col = rail * (wire * (.84 + .4 * uRest) + .22 * exp2(-.22 * rim));
  col += rail * rail * (.43 * wire);
  col *= 1. - uWall;
  float rest = uRest * (1. - uWall);
  if ((slit < -.8 && uWall == 0.) || rest >= 1.) {
    outColor = vec4(col, 1.);
    return;
  }

  vec2 p = (uv - vec2(.5, .33)) * vec2(uRes.x / uRes.y, 1.);
  float wind = sin(uGust);
  p.y -= p.x * (.16 * p.x + .095 * wind);
  float r = max(.001, length(p));
  float angle = atan(p.y, p.x);
  float depth = log(r) - .048 / r;
  float px = r * uRes.y;
  float arc = r * (.16 * wind + .095 * sin(3. * angle + uGust));
  float dust = .022 * sin(7. * angle - 2. * r + uSpray);
  vec3 s = .58 * stream(angle, depth, px, 308., .38, 17., 13., arc + dust);
  s += .78 * stream(angle, depth, px, 188., .61, 10., 47., .65 * arc - dust);
  s += stream(angle, depth, px, 117., .83, 6., 75., -.32 * arc + .56 * dust);
  s += 1.18 * stream(angle, depth, px, 69., 1.08, 4.2, 96., -.62 * arc);

  float front = smoothstep(.05, .49, uPink - .32 * r + .08 * sin(6. * angle + r));
  vec3 dye = mix(rail, uFlare.rgb * uFlare.a, front);
  float beam = .5 + .5 * sin(23. * (angle + arc) + depth + uGust);
  float mist = .035 + .13 * beam * beam + .095 * exp2(-3. * r);
  float heat = 1. + .63 * uRush;
  vec3 pearl = mix(dye, vec3(max(dye.r, max(dye.g, dye.b))), .82);
  vec3 light = dye * (2.15 * s.x + .58 * s.z + mist) + pearl * (1.3 * s.y + .28 * s.x);
  light = 1. - exp2(-light * heat);
  float inside = mix(smoothstep(-.8, .8, slit), 1., uWall) * smoothstep(.065, .25, r);
  outColor = vec4(col + inside * (1. - rest) * light, 1.);
}
