// МЕРКАБА · painted once: split basalt (height, slope, cracks) and the veins of light in cast glass. Both tile.
precision highp float;
uniform vec2 uRes;
out vec4 frag;
vec2 hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
    q += dot(q,q.yzx+33.33);
    return fract((q.xx+q.yz)*q.zy);
}
float noise(vec2 p, vec2 n) {
    vec2 i = floor(p), f = fract(p);
    f = f*f*(3.-2.*f);
    #define H(a) hash(mod(i+a,n)).x
    return mix(mix(H(vec2(0.,0.)),H(vec2(1.,0.)),f.x),mix(H(vec2(0.,1.)),H(vec2(1.,1.)),f.x),f.y);
}
float noise(vec2 p, float n) { return noise(p,vec2(n)); }
float fbm(vec2 p, vec2 n) { float s = 0., a = .5; for (int i=0; i<6; i++) { s += a*noise(p,n); p = p*2.+17.; n *= 2.; a *= .5; } return s; }
float fbm(vec2 p, float n) { return fbm(p,vec2(n)); }
// Flakes: each cell is a tilted plate, its border a crack.
vec2 plates(vec2 p, vec2 n, float tilt) {
    vec2 i = floor(p), f = fract(p), id = vec2(0.), at = vec2(0.);
    float a = 9., b = 9.;
    for (int y=-1; y<=1; y++) for (int x=-1; x<=1; x++) {
        vec2 g = vec2(x,y), k = hash(mod(i+g,n)), r = g+.12+.76*k-f;
        float d = max(abs(r.x+.45*r.y),abs(r.y)*1.1); // angular, not round
        if (d < a) { b = a; a = d; id = k; at = r; } else b = min(b,d);
    }
    return vec2(id.x*.6+dot(at,(hash(id*91.7)-.5)*tilt)+.4,b-a);
}
#ifdef VEIN
void main() {
    vec2 p = gl_FragCoord.xy/uRes;
    vec2 w = vec2(fbm(p*3.,3.),fbm(p*3.+7.3,3.))-.5;
    float a = abs(fbm(p*4.+w*2.6,4.)-.49), b = abs(fbm(p*6.+w*3.4+3.,6.)-.5);
    float broad = smoothstep(.5,.72,fbm(p*2.+w*1.7+9.,2.));
    frag = vec4(exp(-a*42.)*(.25+broad)+.5*exp(-b*60.),broad,exp(-a*16.)*.6,1.);
}
#else
// Slate: long tilted slabs that step down across the beam, a few of them split off, fine striation and grit.
vec2 stone(vec2 uv) {
    float warp = noise(uv*4.,4.)-.5;
    vec2 p = uv+vec2(.07,.035)*warp;
    p.y += .12*sin(6.28318*p.x)*.25;
    vec2 a = plates(p*vec2(3.,8.),vec2(3.,8.),1.5), b = plates(p*vec2(9.,22.)+.3,vec2(9.,22.),1.4), c = plates(p*vec2(31.,64.)+.7,vec2(31.,64.),1.5), d = plates(uv*vec2(84.,150.)+.2,vec2(84.,150.),1.6);
    float some = smoothstep(.5,.62,noise(uv*5.+3.,5.)), crack = smoothstep(.085,.012,a.y)*(.2+.8*some)+.5*smoothstep(.07,0.,b.y)*(1.-some);
    float h = a.x*.72+b.x*.26+c.x*.055+d.x*.02+.12*(fbm(uv*vec2(12.,48.),vec2(12.,48.))-.5)+.03*(noise(uv*vec2(256.,512.),vec2(256.,512.))-.5);
    return vec2(h-.22*crack,1.-min(crack,1.));
}
void main() {
    vec2 uv = gl_FragCoord.xy/uRes, e = vec2(1.2/uRes.x,0.), h = stone(uv);
    frag = vec4(h.x,(stone(uv-e).x-stone(uv+e).x)/(2.4/uRes.x),(stone(uv-e.yx).x-stone(uv+e.yx).x)/(2.4/uRes.x),h.y);
}
#endif
