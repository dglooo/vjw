#version 300 es
// Sub Moth · VeeJay Wizard. The wing root, driver and powder share a frame.
precision highp float;
uniform vec2 uRes;
uniform float uTime, uOpen, uFlight, uBass, uStroke, uWind;
const float TAU = 6.28318531;
mat2 rot(float a) {
  float c = cos(a), s = sin(a);
  return mat2(c,s,-s,c);
}
float rise() { return smoothstep(.35,.94,uOpen); }
float pixels() { return min(uRes.y/922.,uRes.x/mix(710.,1220.,uOpen)); }

vec4 project(vec3 p, float side) {
  p.x *= side;
  p.y -= mix(461.,443.,uOpen);
  p.xz = rot(.038*sin(.95*uTime))*p.xz;
  p.xy = rot(.012*sin(1.37*uTime))*p.xy;
  p.xy += vec2(6.*sin(.72*uTime),6.*sin(1.64*uTime));
  float w = max(.11,1.-p.z/2450.);
  return vec4(p.xy*vec2(2.,-2.)*pixels()/uRes,0.,w);
}

// Sweep about the shoulder, fold out of plane, then roll along the span.
// The hindwing tucks against the abdomen before the forewing closes over it.
mat3 hinge(bool rear) {
  float air = (.042*sin(uTime*3.44)+.023*sin(uTime*6.51)+.047*uStroke)*uFlight;
  float sweep = mix(rear ? .074 : 1.465,.013,uOpen) + .24*air;
  float fold = mix(rear ? 1.46 : .698,.068,uOpen) + air;
  float twist = (rear ? 0. : -.96)*(1.-uOpen);
  vec2 d = vec2(cos(sweep),sin(sweep));
  vec3 span = vec3(cos(fold)*d,-sin(fold));
  vec3 chord = vec3(-d.y,d.x,0.);
  chord = cos(twist)*chord + sin(twist)*cross(span,chord);
  return mat3(span,chord,cross(span,chord));
}

vec3 mount(vec3 local, bool rear) {
  vec3 root = vec3(mix(96.,13.,uOpen),mix(168.,242.,uOpen),rear ? -34. : -31.);
  return root + hinge(rear)*local;
}
vec3 driver(vec2 uv, float z) {
  float lift = rise();
  vec2 center = vec2(399.,mix(43.,102.,lift));
  return mount(vec3(center+uv*mix(76.,194.,lift), z),false);
}
float piston() { return 19.*uStroke + 16.*uBass + 2.*sin(5.8*uTime); }
