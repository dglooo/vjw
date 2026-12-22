#version 300 es
precision highp float;
precision highp int;

uniform vec2 uRes, uYaw;
uniform int uPart;
uniform float uFlow, uSpin, uOpen, uLoad, uDust, uMist;
const vec3 sulphur = vec3(.82, 1., .025);
const float eye = 6.;
const float tau = 6.2831853;
float bell(float d) { return exp(-d*d); }
mat2 turn(float a) { return mat2(cos(a),sin(a),-sin(a),cos(a)); }

// Camera tracks the compressed hub. The contact patch stays on the floor.
float scale() { return min(.4*uRes.y, .406*uRes.x); }
vec2 framing() {
  float offset = min(.96, max(0., .5*uRes.x/scale()-1.23));
  return .5*uRes + scale()*vec2(-offset, .072-uLoad);
}
