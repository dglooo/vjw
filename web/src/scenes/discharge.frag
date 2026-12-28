#version 300 es
precision highp float;
uniform sampler2D uImage, uPrevious, uNoise;
uniform vec2 uRes;
uniform float uClock, uImpact, uAfterglow, uSpill;
out vec4 color;

vec4 fog(vec2 p) {
  vec2 f = fract(p);
  return textureLod(uNoise, (floor(p)+f*f*(3.-2.*f)+.5)/256., 0.);
}

void main() {
  vec2 uv = gl_FragCoord.xy/uRes;
  vec2 p = (uv-.5)*vec2(3.6,3.8);
  vec2 drift = vec2(-.147,.054)*uClock;
  vec2 curl = fog(p*.83+drift*.69).gb-.5;
  p += .95*curl + drift;
  float vapour = .51*fog(p).r + .271*fog(p*2.17+curl).b
               + .151*fog(p*4.23+drift*.48).g + .068*fog(p*11.7).r;
  float sky = smoothstep(.283,.899,vapour);
  vec3 mist = vec3(.002,.003,.009) + vec3(.036,.061,.146)*sky*sky;
  if (uImpact <= 0.) {
    color = vec4(mist,1.);
    return;
  }

  float lod = log2(uRes.y/940.);
  vec3 line = textureLod(uImage,uv,0.).rgb;
  vec3 edge = textureLod(uImage,uv,lod+1.83).rgb;
  vec4 glow = textureLod(uImage,uv,lod+3.79);
  vec4 air = textureLod(uImage,uv,lod+5.32);
  vec4 halo = textureLod(uImage,uv,lod+6.42);
  vec3 c = vec3(1.14,.57,.16)*line.r + vec3(.048,.63,.30)*line.g + vec3(.184,.149,1.18)*line.b;
  c += vec3(.158,.428,1.46)*(edge.g+.45*edge.b);
  c += vec3(.112,.226,1.48)*(.77*glow.b+.93*air.g+1.82*halo.r)*(.72+.58*sky);
  c += vec3(.45,.81,1.01)*(.91*glow.r+.68*air.r);
  c += vec3(.39,.73,.85)*(.68*glow.a+.94*air.a+1.17*halo.a);
  if (uSpill > 0.) {
    // The first wave illuminates more vapour around each channel.
    vec4 wide = textureLod(uImage,uv+.031*curl,lod+7.34);
    float billow = .58*sky + .42*fog(7.1*p+.54*curl).b;
    float spill = .77*air.g + 1.88*halo.g + 3.37*wide.g;
    vec3 cobalt = mix(vec3(.344,.15,1.17),vec3(.069,.449,1.64),billow);
    c += uSpill * (cobalt * spill * (.49 + 1.38*billow)
        + vec3(.29,.59,1.17) * (1.08*halo.a + 2.84*wide.a));
  }
  // Cool from white to violet after the return stroke. The exposure fades
  // outside the shoulder so even a saturated core goes completely dark.
  vec3 channel = min(c,.82)+.18*(1.-exp(-max(c-.82,vec3(0.))/.18));
  vec3 light = channel * pow(vec3(uImpact),vec3(1.15,1.02,.708));
  if (uAfterglow > 0.) {
    // Residual ionization of the last path, cooling without another flash.
    vec3 old = textureLod(uPrevious,uv,0.).rgb;
    vec3 haze = textureLod(uPrevious,uv,lod+3.46).rgb;
    vec3 arc = old + vec3(.15,.31,1.08)*(haze.g+.61*haze.b);
    vec3 tail = min(arc,1.) * pow(vec3(uAfterglow),vec3(1.32,1.16,.78));
    light = max(light,tail);
  }
  color = vec4(mist + (1.-mist)*light,1.);
}
