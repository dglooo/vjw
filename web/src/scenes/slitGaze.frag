#version 300 es
// SLIT VISION · Gaze. Original shader and generated portrait, VeeJay Wizard.
precision highp float;
uniform sampler2D uPlate;
uniform bool uMan;
uniform vec2 uRes;
uniform vec4 uInk;
uniform float uTime, uLook, uMacro, uZoom, uPrint, uContour, uGap, uStrength, uBass;
uniform vec2 uPattern;
uniform float uPhoto;
uniform float uPhaserDepth;
uniform vec3 uPhase; // pitch, beats since impact, wave envelope
out vec4 outColor;

// STAGE_CHEVRON

const vec2 size = vec2(1942., 809.);
float photo(vec2 p, float lod) {
  // Register both prints to the same camera and gaze centres, including macro shots.
  if (uMan) {
    vec2 source = vec2(979.5 + (p.x - 981.) * (526.5 / 526.), p.y - 2.);
    return textureLod(uPlate, source / vec2(1944., 809.), lod).r;
  }
  return textureLod(uPlate, p / size, lod).r;
}

// Pixel coordinates in the original plate, positive X towards the tear duct.
// Do not move either eyelid. Replace the exposed globe, including the old catchlight.
vec2 eye(vec2 p, vec2 centre, float inward, vec2 face) {
  vec2 q = p - centre;
  float x = q.x * inward;
  float upper = -54. + .00214 * (x + 20.) * (x + 20.);
  float lower = 114. - x*x * mix(.00196, .00083, smoothstep(-150., 130., x));
  if (uMan) {
    upper = -47. + .002 * (x + 22.) * (x + 22.);
    lower = 118. - x*x * mix(.00114, .00094, smoothstep(-150., 130., x));
  }
  float lid = min(q.y - upper, lower - q.y);
  float inside = smoothstep(-2., 4., lid) * (1. - smoothstep(181., 211., abs(x)));
  if (inside <= 0.) return face;

  // Inverse yaw on a sphere. The far limbus foreshortens under the lashes.
  float yaw = .36 * uLook + .023 * sin(uTime * 2.2) + .007 * sin(uTime * 10.);
  q.y += 4. * sin(uTime * 1.7) + 6. * abs(uLook) - 22. * uPhase.x;
  float z = sqrt(max(0., 246.*246. - dot(q, q)));
  vec2 iris = vec2(cos(yaw) * q.x - sin(yaw) * z, q.y);
  if (uMan) iris *= 110. / 114.;
  float r = length(iris);
  // Sample real radial fibres from the unoccluded hemisphere. The pupil
  // dilates inside a fixed limbus. The corneal reflection travels less than the iris.
  float pupil = 28. + 6. * uBass + 1.5 * sin(uTime);
  vec2 uv = iris / max(r, 1.) * mix(32., 106., clamp((r - pupil) / (105. - pupil), 0., 1.));
  uv.y = abs(uv.y);
  if (uMan) uv *= 114. / 110.;
  float fibres = photo(centre + uv, .35);
  float edge = smoothstep(pupil - 2., pupil + 1., r);
  float ring = 1. - smoothstep(88., 110., r);
  vec2 tissue = vec2(.046) + edge * ring * vec2(.035 + .96 * fibres, .11 + .69 * photo(centre + uv, 2.6));
  tissue *= mix(.1, 1., edge);

  float shadow = smoothstep(0., 61., q.y - upper);
  float falloff = (.21 + .79 * shadow) * (.76 + .24 * smoothstep(0., 20., lid));
  vec2 white = mix(vec2(.83 + .034 * z / 246.), face, smoothstep(117., 172., abs(x)));
  vec2 globe = mix(tissue, white, smoothstep(104., 117., r));
  globe *= falloff;
  vec2 spot = q - vec2(121. * yaw, -11. * uPhase.x) - (uMan ? vec2(-1., -29.) : vec2(3., -32.));
  vec2 box = abs(spot) - (uMan ? vec2(21., 6.) : vec2(15., 7.));
  float glint = 1. - smoothstep(-1., 2., max(box.x, box.y));
  glint += .37 * exp(-length(spot) * .058) + .87 * (1. - smoothstep(2., 4., length(spot + vec2(25., -5.))));
  return mix(face, globe + glint, inside);
}

// Two interfering trains follow the long arcs of the lids. Refract the engraving
// in the print's relief, leaving the photographic surface and eyeballs registered.
vec2 ripples(vec2 p, float relief) {
  vec2 q = p - vec2(981., 406.);
  vec2 dx = q.x + vec2(526., -526.);
  float y = q.y * 1.83;
  vec2 radius = sqrt(dx * dx + y * y);
  float t = uPhase.y;
  vec2 front = smoothstep(vec2(0.), vec2(230.), vec2(244. + 375. * t) - radius);
  vec2 wave = radius / 128. - .63 * t + .14 * relief;
  wave += .13 * sin(radius.yx * .029 - 2.34 * t) + .11 * sin(.037 * q.y + t);
  vec2 line = abs(fract(wave) - .5) / max(fwidth(wave), vec2(.014));
  vec2 echo = abs(fract(wave + .122) - .5) / max(fwidth(wave), vec2(.012));
  vec2 ridge = exp(-line * line) + .47 * exp(-echo * echo) + .28 * exp(-.39 * line);
  float field = uPhase.z * smoothstep(189., 256., min(radius.x, radius.y))
                * smoothstep(.035, .27, relief);
  return field * vec2(dot(front, sin(wave * 6.2831853)), dot(front, ridge));
}

void main() {
  vec2 screen = gl_FragCoord.xy / uRes;
  screen.y = 1. - screen.y;
  float aspect = uRes.x / uRes.y;
  float pair = max(1390., min(size.x, 800. * aspect)) / uZoom;
  float width = min(size.x, mix(pair, min(1020., 406. * aspect) / uZoom, abs(uMacro)));
  vec2 extent = vec2(width, width / aspect);
  vec2 centre = vec2(981. + uMacro * (526. - .29 * extent.y), 380. + .035 * extent.y);
  centre = clamp(centre, .5 * min(size, extent), size - .5 * min(size, extent));
  vec2 p = centre + (screen - .5) * extent;
  vec3 original = vec3(0.);
  if (uPhoto >= 0.) {
    float cover = min(size.x, size.y * aspect) / max(1., uZoom);
    p = .5 * size + (screen - .5) * vec2(cover, cover / aspect);
    original = texture(uPlate, p / size).rgb;
    if (uPhoto == 1.) {
      outColor = vec4(original, 1.);
      return;
    }
  }
  float inward = p.x < 981. ? 1. : -1.;
  vec2 origin = vec2(981. - inward * 526., 380.);
  vec2 face = eye(p, origin, inward, vec2(photo(p, .26), photo(p, 2.96)));
  float skin = max(0., 1.14 * face.x - .14 * face.y - .042);
  float shine = smoothstep(.8, 1.14, skin);
  // Contours follow the low frequencies of the print, leaving the grain on the skin.
  float z = face.y * (4. + 5. * uContour) + .12 * sin(1.6 * uTime);
  vec2 ripple = vec2(0.);
  if (uPhase.z > 0.) ripple = ripples(p, face.y) * uContour;
  z += .37 * ripple.x * uPhaserDepth;
  float slope = max(.001, fwidth(z));
  float lines = abs(fract(z) - .5) / slope;
  float rim = smoothstep(.055, .38, slope);
  float etch = (.56 * exp(-1.8 * lines * lines) + .26 * exp(-.44 * lines))
                * smoothstep(.009, .08, slope) * (1. - rim) + .62 * rim;
  float tone = mix(skin, .06 * skin + etch, (1. - uPrint) * min(1., 1.2 * uContour));
  // Exchange skin for viridian linework along travelling crests, without a global pulse.
  float crest = min(1., ripple.y);
  tone = mix(tone, min(1., .72 + .38 * etch), .75 * crest);
  tone += .33 * abs(ripple.x) * (etch - .35 * skin);
  vec2 border = min(p, size - p);
  tone *= smoothstep(0., 38., min(border.x, border.y));
  vec3 colour = uInk.rgb * tone + vec3(.7, 1., .9) * shine * .48;

  if (uPhoto >= 0.) {
    outColor = vec4(mix(colour * uInk.a, original, uPhoto), 1.);
    return;
  }
  float d = uPattern.x > 0. ? stageVertical(screen, uRes, uPattern.x, min(.89, uGap * uPattern.y))
                            : stageChevron(screen, uRes, uGap);
  float strength = uStrength;
  float mask = mix(1., smoothstep(-.7, .7, d), strength);
  float seam = exp(-abs(d) * .95) * (.11 + .36 * (1. - uPrint)) * strength;
  outColor = vec4((colour * mask + seam * uInk.rgb) * uInk.a, 1.);
}
