#version 300 es
precision highp float;
precision highp int;

uniform vec2 uRes, uYaw;
uniform int uPart;
uniform sampler2D uNoise;
uniform float uFlow, uSpin, uOpen, uLoad, uDust, uMist;
uniform float uSquat, uRock, uSweep, uRev;
const vec3 sulphur = vec3(.82, 1., .025);
const float eye = 7.6;
const float tau = 6.2831853;
float bell(float d) { return exp(-d*d); }
float band(float x, float radius, float width) { return bell((x-radius)/width); }
mat2 turn(float a) { return mat2(cos(a),sin(a),-sin(a),cos(a)); }
vec4 grit(vec2 p) { return textureLod(uNoise,p/256.,0.); }

// One unit is a tyre radius. All passes share the projected rear axle.
float scale() { return min((.281+.009*uOpen)*uRes.y, .20*uRes.x); }
vec2 framing() {
  // Keep the cut through the door on extra-wide stages.
  return vec2(min(.382*uRes.x,2.48*scale()),.5*uRes.y) - scale()*vec2(.44*uYaw.y,.163+uLoad);
}
float shoulder(float x) { return .976+.296*band(x,.016,1.15)-.095*smoothstep(.85,1.72,x); }
float arch(vec2 p) { return length(vec2(p.x,max(0.,p.y+.008)))-1.043+.036*min(0.,p.y); }
