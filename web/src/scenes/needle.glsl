#version 300 es
precision highp float;
precision highp int;

uniform vec2 uRes;
uniform int uPart;
uniform bool uMirror;
uniform float uSteps, uRows, uClock, uOpen, uSpin, uFlow, uSub, uBass, uHats, uFlex, uLift;
uniform vec3 uWakes;

const float tau = 6.2831853, lens = 2.95;
const vec3 amber = vec3(1.,.53,.135);
const vec3 X = vec3(1,0,0), Y = vec3(0,1,0), Z = vec3(0,0,1);
float sq(float x) { return x*x; }
float bell(float x) { return exp(-x*x); }
float band(float x, float c, float r) { return bell((x-c)/r); }
float sat(float x) { return clamp(x,0.,1.); }
mat2 turn(float a) { return mat2(cos(a),sin(a),-sin(a),cos(a)); }

// Origin at the groove under the diamond. Project the mirror through
// the same tilted lens, keeping the two tips coincident on the surface.
float scale() { return min(uRes.y,.665*uRes.x); }
vec2 anchor() { return vec2(.5,.275)*uRes+vec2(.23,.0)*scale(); }
float pitch() { return .163+.012*sin(.53*uClock); }
float yaw() { return .064*sin(.43*uClock-.35); }
vec3 view(vec3 p) {
  p.xz = turn(yaw())*p.xz;
  p.yz = turn(pitch())*p.yz;
  return p;
}
vec3 world(vec3 p) {
  p.yz = turn(-pitch())*p.yz;
  p.xz = turn(-yaw())*p.xz;
  return p;
}
vec4 project(vec3 p) {
  vec3 q = view(p);
  float w = 1.-q.z/lens;
  return vec4(2.*(anchor()*w+scale()*q.xy)/uRes-w, w-.6,w);
}

float pulse(float run) {
  vec3 t = uWakes-.33*run;
  return dot(cos(31.*t)*exp(-99.*t*t),vec3(1.,.73,.48));
}
vec3 contact() { return vec3(uFlex,0.,-.42*uFlex); }
