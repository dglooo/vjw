#version 300 es
precision highp float;
precision highp int;

uniform vec2 uRes;
uniform vec4 uStrokes;
uniform vec3 uBand;
uniform float uClock, uOpen, uPower, uFlow, uSwell, uClench, uTwist, uGlint, uSpark, uSurge;

const float pi = 3.14159265;
const float eye = 17., level = 1.6, tall = 3.6;
const vec3 KEY = vec3(-.42,.60,.68);

float sq(float x) { return x*x; }
mat2 spin(float a) {
  float s = sin(a), c = cos(a);
  return mat2(c,s,-s,c);
}
// The whole frame is height-locked. Narrow stages step back to keep the magnet.
float fit() { return min(1.,uRes.x/uRes.y/1.08); }
vec2 zoom() { return vec2(uRes.y/uRes.x,1.)*fit(); }
float halfWidth() { return tall*uRes.x/uRes.y/fit(); }
vec3 aim(vec3 p) {
  p.y -= level;
  p.xz = spin(.062*sin(.21*uClock)+.02*sin(.53*uClock+1.))*p.xz;
  p.yz = spin(.016*sin(.17*uClock+2.))*p.yz;
  return p;
}
vec4 project(vec3 p) {
  p = aim(p);
  float d = eye-p.z;
  return vec4(p.xy*zoom()*eye/tall,1.1*d-6.3,d);
}
// The magnet swings on its chains from a crane far above the frame.
void hang(inout vec3 p, inout vec3 n) {
  // Hung with a slight tilt, so the audience sees the underside.
  p.y += .115*p.z-.32;
  n.z -= .115*n.y;
  float calm = 1.-.55*uPower;
  mat2 x = spin(calm*(.021*sin(.83*uClock)+.008*sin(1.31*uClock+2.))), z = spin(calm*.013*sin(.69*uClock+.7));
  float beat = min(min(uStrokes.x,uStrokes.y),min(uStrokes.z,uStrokes.w));
  p.y -= 9.;
  p.xy = x*p.xy; p.yz = z*p.yz;
  n.xy = x*n.xy; n.yz = z*n.yz;
  p.y += 12.66-.035*exp(-9.*beat)*cos(26.*beat)*(.4+.6*uPower);
}
// The heap the wrist grows from. x and z in, height out.
float ground(vec2 q) {
  float back = max(0.,-q.y-.8);
  return -1.70+.55*exp(-q.x*q.x/8.5-q.y*q.y/7.)+.58*exp(-dot(q,q)/3.4)-.10*back*back
    +.045*sin(1.7*q.x+.6)*sin(2.3*q.y)+.03*sin(4.1*q.x+2.*q.y);
}
// Four kicks can travel through the steel at once: height or radius against age.
float front(float at, float speed, float width, float fade) {
  vec4 d = (at-speed*uStrokes)/width;
  return dot(exp(-d*d-fade*uStrokes),vec4(1.));
}
