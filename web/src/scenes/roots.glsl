#version 300 es
precision highp float;
precision highp int;
uniform int uPart;
uniform vec2 uRes;
uniform float uStroke, uKick, uBass, uOpen;

const vec2 sheet = vec2(1672.,941.);
const vec2 hub = vec2(713.,462.);
const vec3 eye = vec3(810.,427.,656.);
const float tau = 6.2831853;

float grain(vec2 p) {
  vec3 q = fract(p.xyx * vec3(.1031,.103,.0973));
  q += dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}

float bell(float x) { return exp(-x*x); }
mat2 rotate(float a) {
  float s = sin(a), c = cos(a);
  return mat2(c,s,-s,c);
}

// Frame the full flange on a narrow monitor, keeping the driver circular.
vec2 viewSize() { return uRes * max(sheet.y/uRes.y,940./uRes.x); }
vec2 aim() {
  return vec2(mix(hub.x,sheet.x*.5,smoothstep(990.,1672.,viewSize().x)),sheet.y*.5);
}

// Roots double as the flower stalks. Each corolla has a separate hinge.
const vec4 flowers[6] = vec4[6](
  vec4(1208.,169.,79.,54.), vec4(1456.,289.,74.,73.),
  vec4(1346.,145.,184.,151.), vec4(111.,437.,153.,135.),
  vec4(222.,834.,257.,208.), vec4(64.,636.,74.,61.)
);
