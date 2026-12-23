#version 300 es
precision highp float;
precision highp int;
uniform vec2 uRes;
uniform float uClock, uFlow, uOpen, uWake, uWave, uPressure, uFlutter, uStroke, uTide;
uniform int uPart;

const float PI = 3.14159265;
const float TAU = 2.0 * PI;
const vec3 pearl = vec3(.62, .84, 1.);
const vec3 blue = vec3(.07, .76, 1.);
const vec3 ice = vec3(.28, 1.03, 1.31);
float sq(float x){ return x*x; }
float sat(float x){ return clamp(x, 0., 1.); }
float gauss(float x){ return exp2(-x*x); }
float hash(float x){
    vec3 v = fract(vec3(x) * vec3(.1031,.1030,.0973));
    v += dot(v,v.yzx+33.33);
    return fract((v.x+v.y)*v.z);
}
mat2 rot(float a) {
    float s = sin(a), c = cos(a);
    return mat2(c,s,-s,c);
}
float pulse(float t, float phase) {
    float d = fract(uWave - .675*t + .5 + phase) - .5;
    return gauss(11.*d) + .26*gauss(23.*(d+.09));
}
// The light comes from above the right edge. Sample a perpendicular section
// of the moving surface swell in both the open water and the animal's skin.
float swell(vec2 p){
    vec2 q = p * 22.;
    float a = sin(q.x + .69*q.y + .39*uClock);
    float b = sin(q.y*1.32 - q.x*.84 - .29*uClock + .78*a);
    return .33*(a + b + sin(q.x*1.7 - .45*q.y + .5*b - .35*uClock));
}

