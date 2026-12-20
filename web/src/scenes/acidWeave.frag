#version 300 es
// ACID WEAVE · VeeJay Wizard. Original study of the screen in IMG_8713.
precision highp float;
uniform vec2 uRes;
uniform float uMask;
uniform float uZoom, uGrain, uTravel, uSpin, uGear, uOpen, uWall, uContour;
out vec4 outColor;
// STAGE_CHEVRON

const float PI = 3.14159265;
struct Strand {
  float gap;
  float height;
  float along;
  float side;
  vec2 axis;
  float tone;
};

// Consecutive circular arcs share a tangent at the crossing. Project onto
// the right arc before unrolling its surface, including the inside of a bend.
Strand curl(vec2 p, vec2 dir, float pitch, float h, float rise, float radius,
            float phase, float depth, float seed, float hand) {
  vec2 crossDir = vec2(-dir.y, dir.x);
  vec2 q = vec2(dot(p, dir), dot(p, crossDir));
  float lane = floor(q.y / pitch + .5);
  float id = seed + lane * 2.37;
  h *= 1. + .125 * sin(2.17 * id);
  q.y -= pitch * lane;
  q.x += phase + .64 * sin(id);
  float offset = .5 * (h * h / rise - rise);
  float arc = floor(q.x / (2. * h) + .5);
  float turn = hand * (1. - 2. * mod(arc, 2.));
  vec2 v = vec2(q.x - 2. * h * arc, q.y + turn * offset);
  if (turn * v.y * h < abs(v.x) * offset) {
    arc += sign(v.x);
    turn = -turn;
    v = vec2(q.x - 2. * h * arc, q.y + turn * offset);
  }
  float d = max(length(v), .00001);
  vec2 n = turn * v / d;
  float a = atan(turn * n.x, n.y);
  float span = 2. * atan(h, offset);
  float t = arc + a / span;
  float z = hand * sin(PI * t);
  float along = t * span * (offset + rise);
  float width = radius * (1. + .17 * z + .11 * sin(8. * along + id - uTravel));
  float across = turn * (d - offset - rise);
  float side = clamp(across / width, -1., 1.);
  return Strand(abs(across) - width, depth + .145 * z, along, side,
                dir * n.x + crossDir * n.y, id + hand);
}

float randomTile(vec2 p) {
  vec3 q = fract(p.xyx * vec3(.1031,.1030,.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

// Staggered rows of overlapping lancets. The lip throws a narrow black shadow
// onto the next row. Fade to the mean on silhouettes and small preview tiles.
vec2 scales(vec2 uv, float aa) {
  vec2 a = fract(uv) - .5, b = fract(uv + .5) - .5;
  vec2 q = dot(a,a) < dot(b,b) ? a : b;
  float grain = randomTile(floor(2. * (uv - q) + .5));
  float y = abs(q.y), x = q.x + .43 * y;
  float rim = .45 - x - 1.55 * y;
  float plate = smoothstep(-aa, aa, rim);
  float lip = 1. - smoothstep(.02, .095 + aa, abs(rim - .1));
  float bead = 1. - smoothstep(.04, .14 + aa, length(vec2(.68 * (x - .16), q.y + .05)));
  float facet = (.42 + .86 * x - .78 * q.y) * (.68 + .58 * grain);
  vec2 enamel = plate * vec2(facet + .47 * lip, bead * (.45 + .96 * grain) + lip * .32);
  return mix(enamel, vec2(.42,.18), smoothstep(.085, .28, aa));
}

vec3 surface(Strand s, float ao, float pixel) {
  float roundness = sqrt(max(0., 1. - s.side * s.side));
  vec3 n = vec3(s.axis * s.side, roundness);
  float flow = s.along - .112 * uTravel - .027 * uGear;
  float angle = asin(s.side) + .65 * sin(4. * flow + s.tone) + .55 * uSpin;
  vec2 uv = vec2(flow * 29., 4.8 * angle + flow * 9.) / uGrain;
  float aa = clamp(pixel * 23. / (uGrain * max(.05, roundness)), .022, .31);
  vec2 tile = scales(uv, aa);
  float key = max(0., dot(n, vec3(-.48,.61,.63)));
  float glint = max(0., dot(n, vec3(-.31,.50,.81)));
  float edge = max(0., dot(n, vec3(.85,-.42,.32)));
  float back = .5 + .5 * sin(9. * flow + 1.7 * uTravel + s.tone);
  float depth = smoothstep(-.32,.19,s.height);
  float shade = (.08 + .92 * depth) * ao;
  float foil = .075 + .47 * roundness + key * key + .55 * pow(edge,5.);
  float shadeMix = sin(s.tone) + .52 * sin(1.1 * uTravel + 4. * flow);
  float pink = smoothstep(.54, .79, shadeMix + .6 * uWall + .16 * uOpen);
  vec3 dye = mix(vec3(.012,1.,.41), vec3(1.,.025,.61), pink);
  vec3 pearl = mix(vec3(.78,1.,.95), vec3(1.,.83,.98), pink);
  float spark = .23 + .59 * back + 1.63 * pow(glint, 8.);
  vec3 c = dye * (.035 + 1.58 * tile.x) * foil
         + pearl * (tile.y * spark + .19 * tile.x * back + uOpen * (.45 * tile.y + .62 * tile.x * glint)) * (foil + .13);
  float line = 1. - smoothstep(.001, .004, abs(s.gap));
  return mix(c, dye * (line + tile.y * .37), uContour) * shade;
}

void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  float slit = stageChevron(vec2(uv.x, 1. - uv.y), uRes, 1.);
  float mask = mix(smoothstep(-.8, .8, slit), 1., max(uWall, 1. - uMask));
  float outline = (1. - smoothstep(.8, 2.2, abs(slit))) * uContour * uMask;
  float t = uTravel;
  float zoom = uZoom * (.95 + .13 * uOpen + .046 * sin(t) + .035 * sin(uGear));
  float pixel = 1. / (uRes.y * zoom);
  vec2 p = (gl_FragCoord.xy - .5 * uRes) * pixel;
  float lean = .33 * sin(.46 * t + .6) + .08 * sin(uGear);
  vec2 dir = vec2(sin(lean), cos(lean));
  p += .054 * sin(5. * p.yx + vec2(-t, .73*t));
  p += .031 * sin(vec2(6. * p.x + p.y, 7. * p.y - 3. * p.x) + .84 * t);
  p.x += .127 * sin(.8 * t + .45 * uGear);
  float advance = .09 * t + .048 * uGear;
  Strand strands[5];
  strands[0] = curl(p, dir, .68, .257, .162, .111, advance, .025, 1.14, 1.);
  strands[1] = curl(p, dir, .68, .257, .162, .093, advance, .025, 1.14, -1.);
  vec2 skew = vec2(.91, -.415);
  strands[2] = curl(p + .27, skew, .735, .29, .181, .115, -.64 * advance, -.104, 4.72, 1.);
  strands[3] = curl(p + .27, skew, .735, .29, .181, .084, -.64 * advance, -.104, 4.72, -1.);
  strands[4] = curl(p, vec2(.8,.6), .54, .212, .116, .1, .27 * t, -.22, 2.47, 1.);
  Strand front = strands[0];
  float z = -1.;
  for (int i = 0; i < 5; ++i) {
    Strand s = strands[i];
    if (s.gap < pixel && s.height > z) {
      z = s.height;
      front = s;
    }
  }
  float ao = 1.;
  for (int i = 0; i < 5; ++i) {
    Strand s = strands[i];
    ao *= 1. - .87 * smoothstep(.0, .105, s.height - z) * (1. - smoothstep(.0, .10, s.gap));
  }
  vec3 col = surface(front, ao, pixel) * (1. - smoothstep(-pixel, pixel, front.gap));
  outColor = vec4(col * mask + outline * vec3(.66,1.,.89), 1.);
}
