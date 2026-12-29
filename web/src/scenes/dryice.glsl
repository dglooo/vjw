#version 300 es
precision highp float;
precision highp int;
uniform vec2 uRes;
uniform float uClock, uFlow, uOpen, uPunch, uHats, uBass;
uniform vec4 uSnares;
uniform bool uMist;
const float lens = 4050.;
const vec3 camera = vec3(0.,0.,lens);
const float bevel = .119;
const vec3 silver = vec3(.49,.71,1.);
const vec3 cyan = vec3(.005,.9,1.);
float sq(float x) { return x*x; }
float bell(float x) { return exp2(-x*x); }
vec2 span() { return uRes*max(470.5/uRes.y,710./uRes.x); }
float crack() {
  return exp(-7.*min(min(uSnares.x,uSnares.y),min(uSnares.z,uSnares.w)));
}
float origin() { return 19.+7.*sin(.88*uClock)+6.*crack(); }
float spray() { return smoothstep(.73,1.,uOpen); }
vec3 beam(float y) {
  float width=4.45+.89*uBass;
  return cyan*(.11*bell(y/32.)+.38*bell(y/9.)+1.13*bell(y/width))
    +vec3(.44,.56,.62)*bell(y/1.1);
}
