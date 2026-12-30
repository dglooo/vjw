// Two lights without lamps: the wet air around the past is red, around the future it is blue. x red, y blue.
uniform sampler2D uNoise;
uniform vec4 uRed, uBlue; // centre, strength
uniform vec2 uDeep; // what little light the forest itself holds
uniform float uDrift, uHaze, uMirror, uCore; // the heart of a glow, m²
#define EYE (cameraPosition*vec3(1.,uMirror,1.))

vec3 unit(vec3 v) { return v/max(length(v),1e-5); } // where the skin folds onto itself a normal can be zero
vec4 noiseAt(vec2 p) {
    vec2 f = fract(p);
    return textureLod(uNoise,(floor(p)+f*f*(3.-2.*f)+.5)/256.,0.);
}
// Light scattered towards the eye by even mist around a glow, up to the distance D. Whatever stands in the way cuts it.
float glow(vec3 o, vec3 d, float D, vec4 l) {
    vec3 q = l.xyz-o;
    float b = dot(q,d), h = sqrt(max(dot(q,q)-b*b,0.)+uCore);
    vec3 p = o+d*clamp(b,0.,D);
    vec4 bank = noiseAt(p.xz*.9+vec2(p.y*1.7,uDrift*.21)+l.w), wisp = noiseAt(vec2(p.x+p.z,p.y*1.9)*2.6+1.7*bank.rg-uDrift*.17);
    return l.w*(atan((D-b)/h)+atan(b/h))/(h*(1.+.55*h*h))*(.1+1.5*bank.b*bank.b+.7*wisp.r*bank.g);
}
vec2 air(vec3 o, vec3 d, float D) {
    if (uMirror < 0.) { // the mirrored eye is under the flood: its ray begins where it leaves the water
        float s = min(D,-o.y/max(d.y,1e-3));
        o += d*s;
        D -= s;
    }
    vec4 bank = noiseAt(vec2(atan(d.x,-d.z)*2.6,d.y*5.)+vec2(.03*uDrift,7.));
    vec2 deep = uDeep*exp(-9.*abs(d.y-.03))*(.35+1.1*bank.r)*(1.-exp(-.045*D));
    return uHaze*vec2(glow(o,d,D,uRed),glow(o,d,D,uBlue))+deep;
}
// Light of the two glows on a surface.
vec2 lit(vec3 p, vec3 n, float wrap) {
    vec3 r = uRed.xyz-p, b = uBlue.xyz-p;
    float rr = dot(r,r), bb = dot(b,b);
    return vec2(uRed.w*max(0.,(dot(n,r)/sqrt(rr)+wrap)/(1.+wrap))/(.4+rr),uBlue.w*max(0.,(dot(n,b)/sqrt(bb)+wrap)/(1.+wrap))/(.4+bb));
}
