#version 300 es
precision highp float;
precision highp int;
uniform vec2 uRes;
uniform vec3 uJoints[56];
uniform float uOpen, uYaw, uClock, uFlow, uHats, uForce;
uniform bool uTile, uShell;
out vec3 vColor;
const float TAU=6.2831853;

vec3 swivel(vec3 p,float a) {
  float s=sin(a),c=cos(a);
  vec2 v=mat2(c,s,-s,c)*vec2(p.x-836.,p.z);
  return vec3(836.+v.x, p.y + .19*(v.y-p.z), v.y);
}
void grain(vec3 p, float d, vec3 rgb) {
  float pixel=min(uRes.x/1672.,uRes.y/941.);
  vec2 xy=(p.xy-vec2(836.,462.5))*vec2(1.934,-1.964)*pixel/uRes;
  gl_Position=vec4(xy,-p.z/1400.,1.);
  gl_PointSize=max(1.05,d*pixel*(uTile?3.45:1.));
  vColor=rgb;
}
float sq(float x){return x*x;}
