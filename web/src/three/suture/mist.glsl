precision highp float;
uniform vec2 uRes;
uniform float uFlow,uClock;
uniform sampler2D uNoise;
out vec4 frag;

vec4 noiseAt(vec2 x) {
  vec2 f=fract(x);
  return textureLod(uNoise,(floor(x)+f*f*(3.-2.*f)+.5)/256.,0.);
}
float mist(){
  vec2 p=gl_FragCoord.xy/uRes;
  vec2 q=p*vec2(1.,.72);
  vec4 n=noiseAt(5.*q+vec2(-.14*uFlow,.051*uClock));
  vec4 m=noiseAt(12.*q+1.51*n.rb+vec2(.13*uClock,0.));
  vec4 v=noiseAt(47.*q+1.61*m.ag);
  float aisle=exp2(-13.*abs(p.x-.5));
  float haze=.249*n.g+.112*m.g+.064*v.r-.214;
  return .594+.193*smoothstep(.19,1.,p.y)+.073*aisle+haze;
}
