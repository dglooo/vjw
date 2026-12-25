precision highp float;
precision highp int;
uniform float uClock, uFlow, uOpen, uSpark, uLaser, uSlice;
const vec3 ice = vec3(.81,.915,1.);
const vec3 ruby = vec3(1.,.021,.044);
float bell(float x) { return 1./(1.+x*x); }
float hash(vec2 q) {
    vec3 k = fract(q.xyx*vec3(.1031,.1179,.1099));
    k += dot(k,k.yzx + 31.32);
    return fract((k.x+k.y)*k.z);
}
float cut(float y) { return uLaser*uOpen*bell(41.*(y-uSlice)); }
float red(vec3 p) {
    return smoothstep(0.,1.,1.94*uOpen-.47-.235*(p.x+p.y));
}
