#version 300 es
// Original VeeJay Wizard negative-space poster.
precision highp float;
uniform sampler2D uPlate, uInk, uNoise;
uniform vec4 uXf;
uniform vec2 uRes;
uniform float uTravel, uSwap, uBass, uSpark, uRows;
uniform bool uReady, uLive;
out vec4 outColor;

vec2 field(vec2 p) { return textureLod(uNoise, p / 256., 0.).rg; }

// Marbled dye under a moving lattice of triangular cuts. Red and blue
// channels of each facet are chosen by its own normal, not by the beat.
vec3 fracture(vec2 p, out float tear) {
  float t = uTravel;
  vec2 drift = vec2(-.62, .24) * t;
  vec2 q = vec2(5.4*p.x + 1.3*p.y, 4.5*p.y + 4.7*p.x) + drift;
  q.x += .23*sin(t*.73 + q.y*.67);
  vec2 dye = q * vec2(1.2, 5.7) + drift.yx;
  vec2 wave = field(dye);
  vec2 vein = field(dye*3.1 + 3.4*wave);
  float grit = field(dye*9.1 + 3.*vein).x;
  tear = dot(vec3(wave.x, vein.x, grit) - .5, vec3(.014, .007, .004));
  vec2 tile = floor(q), f = fract(q);
  vec2 a = field(tile + .5);
  if (a.x > .5) f.x = 1. - f.x;
  float side = step(f.y, f.x);
  vec2 cut = field(tile.yx + vec2(37., 19.) + .5 + side * 71.);
  float value = .08 + .74*cut.x + .24*(f.y-f.x) +
                dot(vec3(wave.y, vein.y, grit) - .5, vec3(.53,.22,.1));
  vec3 plum = vec3(.145,.007,.31);
  vec3 violet = vec3(.51,.008,.99);
  vec3 magenta = vec3(1.,.009,.83);
  vec3 lilac = vec3(.995,.82,1.);
  vec3 paint = mix(plum, violet, smoothstep(.01,.47,value));
  paint = mix(paint, magenta, smoothstep(.11,.76,cut.y+.31*value-.12));
  paint = mix(paint, lilac, smoothstep(.664,.938,value));
  return paint * (.78 + .26*smoothstep(.03,.56,value)) +
         uSpark * smoothstep(.52,.9,value) * vec3(.13,.24,.16);
}

// A few large wedges cut in from opposite edges of the sheet.
float wedges(vec2 p, float tear) {
  float t = uTravel;
  vec2 edge = p.y < .5 ? p : 1.-p;
  edge.x += .027*sin(t*.91 + 5.*p.y);
  float a = .19 - .94*edge.x + .033*sin(.83*t);
  float b = min(1.45*(edge.x-.45), .72*(.77-edge.x)) + .025*cos(t);
  float c = min(1.75*(edge.x-.84), .84*(1.-edge.x));
  float d = min(1.6*(edge.x-.27), .98*(.36-edge.x));
  float gap = max(max(a,b), max(c,d)) - edge.y + tear;
  float sliver = min(1.2*(p.x-.924), .5*(1.06-p.x));
  gap = max(gap, sliver - abs(p.y - .59 + (p.x-.97)*1.32 - .073*sin(t*.62)));
  return smoothstep(-.0015,.0015,gap);
}

void main() {
  vec2 p = gl_FragCoord.xy / uRes;
  p.y = 1. - p.y;
  float t = uTravel, s = uSwap;
  float impact = 4.*s*(1.-s);
  float grain = field(gl_FragCoord.xy + floor(t*16.) * vec2(73., 41.)).x - .5;

  // Close the leading on bass, then compress both rows below the eyes on a drop.
  float top = mix(.100, .218, s) - .016*uBass;
  float base = mix(.942, .976, s) + .009*uBass;
  vec2 uv = vec2(p.x, (p.y-top)/(base-top));
  float row = floor(uv.y*uRows);
  float signX = 1. - 2.*mod(row,2.);
  uv.x = .5 + (uv.x-.5) * (1.050 - .012*uBass + .034*impact);
  uv.x += signX * (.006*sin(t*1.32) + .004*uBass + .016*impact);
  float mask = textureGrad(uInk, uv, vec2(1./uRes.x,0.), vec2(0.,1./((base-top)*uRes.y))).a;
  if (any(greaterThan(abs(uv-.5),vec2(.5)))) mask = 0.;

  // The portrait moves as one print behind the cuts. A live feed uses the
  // camera's cover transform including its mirror setting.
  float eyes = mix(.236,.116,s);
  vec2 scale = vec2(.925, mix(1.037,.937,s)) / (1. + .019*uBass);
  vec2 pos = vec2(.5,.154) + (p - vec2(.5,eyes)) * scale;
  // Fit the forehead to the available print above the eyes as the ground opens.
  pos.y += max(0., eyes*scale.y-.153) * (1.-smoothstep(0.,eyes,p.y));
  pos.x += .015*sin(.71*t) + .011*s;
  if (uLive) pos = p*uXf.xy + uXf.zw;
  vec3 source = texture(uPlate, pos).rgb;
  float gray = uReady ? dot(source, vec3(.2126,.7152,.0722)) : .62;
  float printValue = smoothstep(.042, uLive ? .77 : .735, gray + .067*grain);
  float paper = mix(.144, .016, s) + mix(.829,.894,s) * printValue;
  float tear;
  vec3 colour = fracture(p, tear);
  vec3 black = vec3(.013,.009,.014);
  vec3 outer = mix(black, colour * (.57 + .26*sin(27.*p.x + t)), wedges(p,tear));
  float side = smoothstep(.22,.44,abs(p.x-.5));
  float lift = uLive ? .12 + .33*side : .34*side;
  vec3 ink = mix(vec3(paper + lift*(1.-printValue)), colour, s);
  vec3 ground = mix(outer, vec3(paper), s);
  vec3 rgb = mix(ground, ink, mask) + grain*.052;
  outColor = vec4(clamp(rgb,0.,1.), 1.);
}
