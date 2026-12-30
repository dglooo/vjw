// КОРА · baked once: what bark is made of close up. One tile of fibre, crumbs, torn contour and stains, and its slopes.
precision highp float;
precision highp int;
uniform sampler2D uNoise;
uniform vec2 uRes;
layout(location=0) out vec4 stuff; // fibre along v, crumbs, contour of a tear, stains
layout(location=1) out vec4 slope; // of the fibre, of the crumbs

vec4 at(vec2 i, vec2 per, int s) { return texelFetch(uNoise,(ivec2(mod(i,per))+ivec2(s*37,s*91))&255,0); }
vec4 vn(vec2 p, vec2 per, int s) {
    vec2 i = floor(p), f = fract(p);
    f = f*f*f*(f*(f*6.-15.)+10.);
    return mix(mix(at(i,per,s),at(i+vec2(1.,0.),per,s),f.x),mix(at(i+vec2(0.,1.),per,s),at(i+1.,per,s),f.x),f.y);
}
float worley(vec2 p, vec2 per, int s) {
    vec2 i = floor(p), f = fract(p);
    float d = 9.;
    for (int y=-1; y<2; y++) for (int x=-1; x<2; x++) {
        vec2 o = vec2(x,y);
        vec4 h = at(i+o,per,s);
        vec2 r = o+h.xy-f;
        d = min(d,dot(r,r)*(1.+2.*h.z));
    }
    return sqrt(d);
}
float fibre(vec2 p) {
    // Strands that part, cross and fray.
    vec4 bend = vn(p*vec2(5.,3.),vec2(5.,3.),1);
    p.x += .035*(bend.x-.5)+.012*(vn(p*vec2(14.,9.),vec2(14.,9.),2).x-.5);
    float sum = 0., amp = .5, tone = 1.;
    vec2 k = vec2(22.,2.);
    for (int o=0; o<4; o++) {
        vec2 n = vn(p*k,k,3+o).xy;
        float ridge = 1.-abs(2.*n.x-1.);
        sum += amp*ridge*ridge*mix(1.,n.y*1.6,.5)*tone;
        tone = mix(1.,ridge,.4);
        k *= vec2(2.,2.);
        amp *= .56;
    }
    return sum;
}
float crumb(vec2 p) {
    float a = worley(p*17.,vec2(17.),9), b = worley(p*41.,vec2(41.),10), c = worley(p*97.,vec2(97.),11);
    return .5*smoothstep(.75,.05,a)+.32*smoothstep(.75,.05,b)+.18*smoothstep(.8,.1,c);
}
float fbm(vec2 p, vec2 k, int s) {
    float v = 0., a = .54;
    for (int o=0; o<4; o++) { v += a*vn(p*k,k,s+o).x; k *= 2.; a *= .5; }
    return v;
}
void main() {
    vec2 p = gl_FragCoord.xy/uRes, e = vec2(1./uRes.x,0.);
    float f = fibre(p), c = crumb(p);
    // A tear runs in lobes, and across the fibre it ends in teeth.
    float tooth = vn(p*vec2(120.,5.),vec2(120.,5.),20).x, tear = fbm(p,vec2(5.,4.),14)+.16*(tooth*tooth-.3)+.1*(f-.4);
    stuff = vec4(f,c,tear,fbm(p,vec2(3.),24));
    slope = vec4(fibre(p+e)-f,fibre(p+e.yx)-f,crumb(p+e)-c,crumb(p+e.yx)-c)*uRes.x/40.;
}
