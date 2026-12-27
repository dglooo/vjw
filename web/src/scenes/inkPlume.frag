#version 300 es
precision highp float;
uniform sampler2D uNoise;
uniform vec2 uRes;
in vec2 vRest;
in vec3 vInk;
out vec4 color;

vec4 dust(vec2 p) {
  return textureLod(uNoise,(p+.5)/256.,0.)*2.-1.;
}

void main() {
  // A square of ink goes darker as it turns edge-on. Folded sheets also cross
  // each other, accumulating extinction with each pass over the same pixel.
  vec2 dx = dFdx(vRest)*uRes.y, dy = dFdy(vRest)*uRes.y;
  float area = abs(dx.x*dy.y-dx.y*dy.x);
  float fold = .32+.68*sqrt(min(16.,area));

  vec4 veil = dust(vRest*vec2(11.,27.));
  vec4 grain = dust(vRest*vec2(29.,105.)+1.2*veil.zw);
  vec4 silk = dust(vRest*vec2(61.,332.)+1.59*grain.xy+veil.xy);
  float across = abs(vInk.x);
  float rib = .57*veil.x+.31*grain.z+.15*silk.x;
  float s = across+.088*rib;
  float density = exp2(-s*s*mix(8.6,3.4,min(vInk.z,1.)));
  density *= (1.-smoothstep(.78,1.,across))*max(.08,1.+rib+.35*silk.y);
  float opacity = 1.-exp2(-vInk.y*density*fold);
  color = vec4(.009,.002,.001,opacity);
}
