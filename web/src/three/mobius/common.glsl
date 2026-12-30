precision highp float;
uniform sampler2D uNoise;
uniform float uClock,uFlow,uBass,uStroke,uLap,uOpen;
out vec4 frag;
vec4 noiseAt(vec2 x) {
  vec2 f=fract(x);
  return textureLod(uNoise,(floor(x)+f*f*(3.-2.*f)+.5)/256.,0.);
}
vec3 tint(float s){
  float x=mod(s+30.,uLap)-30.;
  float blue=smoothstep(36.,73.,x)*(1.-smoothstep(166.,216.,x));
  return mix(vec3(1.,.078,.047),vec3(.052,.312,.947),blue);
}
