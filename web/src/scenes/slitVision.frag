#version 300 es
// SLIT VISION · VeeJay Wizard. Original shader.
precision highp float;
uniform vec2 uRes;
uniform vec4 uCrop, uInk;
uniform sampler2D uCam, uRef;
uniform float uTime, uSlits, uContour, uSweep, uTilt, uOpen, uPrint, uWire, uTracks, uFollow;
out vec4 outColor;

float luma(vec2 uv) {
  return dot(texture(uCam, uv).rgb, vec3(.255, .645, .1));
}

float portrait(vec2 p) {
  vec2 c = uCrop.xy + (p - .5) * uCrop.zw;
  vec2 d = 1. / vec2(textureSize(uCam, 0));
  float raw = luma(c);
  float soft = .44 * raw + .14 * (luma(c+vec2(d.x,0.)) + luma(c-vec2(d.x,0.))
             + luma(c+vec2(0.,d.y)) + luma(c-vec2(0.,d.y)));
  vec2 s = d * max(2.2, uCrop.w / d.y * .022);
  vec2 t = vec2(s.x, -s.y);
  float a = luma(c-s), b = luma(c+s), e = luma(c-t), f = luma(c+t);
  float low = .25 * (a+b+e+f);
  float relief = soft - low;
  vec2 ref = texelFetch(uRef, ivec2(0), 0).rg;
  float gain = clamp(.4 / max(.01, ref.r), .82, 1.68);
  float dim = min(1., ref.r / max(ref.g, .0001));
  float exposure = (raw + .48 * relief + 1.17 * (raw - soft)) * gain;
  float skin = smoothstep(.045, .68, exposure);
  skin = mix(skin, sqrt(skin), .54);

  // Isolines of the same emulsion. Resolve steep gradients as a single lit rim.
  float h = (soft * .82 + low * .18) * gain;
  float z = h * (5. + 10. * uContour) + .23 * sin(uTime * 1.71);
  float fw = max(.009, fwidth(z));
  float line = abs(fract(z) - .5) / fw;
  float contours = (.57 * (1. - smoothstep(.17, 1.12, line)) + .19 * exp(-.58 * line))
                   * smoothstep(.004, .04, fw) * (1. - smoothstep(.28, .87, fw));
  float rim = clamp(3.2 * abs(relief) + .74 * length(vec2(b-a, f-e)), 0., 1.);
  float spec = smoothstep(.36, .82, raw * gain) * smoothstep(.05, .21, relief);
  float etch = contours * (.34 + rim) + rim * (.38 + .45 * skin) + spec;
  float solar = smoothstep(.05, .64, h + 1.75 * relief) * (1. - smoothstep(.52, .98, h));
  float plate = mix(etch, solar * .74 + .58 * etch, smoothstep(0., .46, uPrint));
  plate = mix(plate, skin + .09 * rim + .42 * spec, smoothstep(.43, 1., uPrint));
  return dim * mix(skin, plate, min(1., 1.19 * uContour));
}

// A blade has two independently moving edges and either a pointed or a flat foot.
float blade(vec2 p, float x, float rake, float w, float taper) {
  float halfWidth = w * uSlits * (1. - .76 * uOpen) * (1. - .22 * uPrint);
  float width = halfWidth * (1. + (p.y - .5) * 2. * taper * uTilt);
  return abs(p.x - x - rake * (p.y - .5) * uTilt) - width;
}
float cutters(vec2 p) {
  float r = uSweep;
  float d = blade(p, .024 + .039*r, -.073, .049,  .97);
  d = min(d, blade(p, .105 + .045*r,-.069, .012, -.89));
  d = min(d, blade(p, .375 + .054*r, .099, .045,  .98));
  d = min(d, blade(p, .455 + .038*r, .109, .013, -.91));
  d = min(d, blade(p, .621 + .067*r,-.129, .052, -.96));
  d = min(d, blade(p, .862 - .036*r, .087, .024,  .85));
  d = min(d, blade(p, .963 - .029*r, .168, .061, -.98));
  return d * uRes.x;
}

float hash(vec2 p) {
  vec3 q = fract(p.xyx * vec3(.1031, .1099, .0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

// Fold the tracks around right-angle elbows, interrupt with pads and travelling gaps.
float circuit(vec2 p, float scale) {
  vec2 q = p * scale + vec2(uTime * .21 + uSweep * .17, .08 * uTime);
  vec2 tile = floor(q);
  float seed = hash(tile);
  vec2 corner = fract(q);
  if (seed > .5) corner.x = 1. - corner.x;
  bool flip = corner.x + corner.y > 1.;
  if (flip) corner = 1. - corner;
  float track = max(corner.x, corner.y);
  float bend = .5 * max(0., .053 - abs(corner.x-corner.y));
  float lane = (track + bend) * 6.;
  float id = hash(vec2(seed, floor(lane) + (flip ? 10. : 0.)));
  float distance = abs(fract(lane) - .5);
  float path = corner.y - corner.x;
  float stop = .87 * (id - .66);
  vec2 via = vec2((floor(lane) + .5) / 6.);
  if (stop > 0.) via.x -= stop;
  else via.y += stop;
  float pad = length(corner - via) * 6.;
  float gap = fract(6. * path + id * 31. - uTime * (1. + 3. * id));
  float flow = .24 + .72 * smoothstep(.14, .79, fract(path * .77 - uTime * .36 + id));
  float trace = (1. - smoothstep(.023, .072, distance)) * mix(.16, 1., smoothstep(.18, .31, gap));
  float node = 1. - smoothstep(.034, .075, abs(pad - .134));
  float glow = .27 * exp(-10. * distance) + .47 * exp(-6. * pad);
  return smoothstep(.38, .43, id) * (flow * (trace + glow) + node);
}

void main() {
  vec2 p = gl_FragCoord.xy / uRes;
  p.y = 1. - p.y;
  float d = cutters(p);
  float edge = 1. - smoothstep(.55, 1.71, abs(d));
  float line = edge + .39 * exp(-abs(d) * .23);
  float mask = mix(1., smoothstep(-.8, .8, d), smoothstep(0., .045, uSlits));
  float tracks = max(1. - uFollow, uTracks);
  float wire = max(uWire, (1. - uFollow) * (.35 + .35 * sin(.95 * uTime)));
  float value = 0.;
  if (tracks < 1.) value = portrait(p) * mask;
  if (tracks > 0.) {
    vec2 uv = (p - .5) * vec2(uRes.x / uRes.y, 1.);
    float code = circuit(uv, 2.8) + .66 * circuit(uv.yx + .76, 1.3);
    value = mix(value, code * mix(1., mask, wire), tracks);
  }
  value = mix(value, line, wire * smoothstep(0., .04, uSlits));
  vec3 ink = uInk.rgb * value + smoothstep(.84, 1.4, value) * .55;
  outColor = vec4(ink * uInk.a, 1.);
}
