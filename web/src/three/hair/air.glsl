// Red fog with a light in it, black water below. Everywhere: x the red light, y the cold sheen.
uniform sampler2D uNoise;
uniform vec3 uKey; // towards the light in the fog
uniform float uHaze, uClear, uAge;
uniform vec2 uSwell; // slope of the water, waves per metre
uniform vec4 uDrips[8]; // where a drop fell: x, z, seconds ago, how hard

vec4 noiseAt(vec2 p) {
    vec2 f = fract(p);
    return textureLod(uNoise,(floor(p)+f*f*(3.-2.*f)+.5)/256.,0.);
}
vec4 hash4(float i) {
    vec4 h = fract(i*vec4(.1031,.11369,.13787,.1099));
    h += dot(h,h.wzxy+19.19);
    return fract((h.xyzw+h.zwxy)*h.ywzx);
}
vec3 unit(vec3 v) { return v/max(length(v),1e-5); }
float through(float z) { return exp(-uHaze*max(0.,z-uClear)); }
/** Slope of the water: a slow swell, and a ring for every drop. */
vec2 ripple(vec2 p) {
    vec4 a = noiseAt(p*uSwell.y+.21*uAge), b = noiseAt(p*uSwell.y*2.7-.3*uAge+a.rg);
    vec2 n = uSwell.x*(a.rg+.6*b.gb-.8);
    for (int i=0; i<8; i++) {
        vec4 D = uDrips[i];
        vec2 e = (p-D.xy)*uSwell.y;
        float r = length(e)+1e-3, x = r-.9*D.z;
        n += e/r*D.w*sin(21.*x)*exp(-30.*x*x-1.3*D.z)/(1.+3.*r);
    }
    return n;
}
/** Light in a hair, after Marschner et al. 2003 with the fits of Karis, Physically Based Hair Shading in Unreal, SIGGRAPH 2016:
    off the surface, through it, and back from its far wall. */
float gauss(float x, float w) { return exp(-.5*x*x/(w*w))*.4/w; }
vec3 hairLight(vec3 T, vec3 V, vec3 L, float tilt, float rough) {
    float sl = dot(T,L), sv = dot(T,V), th = sl+sv+tilt;
    vec3 l = L-sl*T, v = V-sv*T;
    float turn = clamp(dot(l,v)/sqrt(dot(l,l)*dot(v,v)+1e-4),-1.,1.);
    return vec3(gauss(th+.07,rough)*.25*sqrt(max(0.,.5+.5*turn)),gauss(th-.035,rough*.8)*exp(-3.65*turn-3.98),gauss(th-.14,rough*2.)*exp(17.*turn-16.78));
}
