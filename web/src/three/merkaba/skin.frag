// МЕРКАБА · painted once: split basalt (height, slope, cracks) and the veins of light in cast glass. Both tile.
precision highp float;
uniform vec2 uRes;
out vec4 frag;
vec2 hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
    q += dot(q,q.yzx+33.33);
    return fract((q.xx+q.yz)*q.zy);
}
float noise(vec2 p, float n) {
    vec2 i = floor(p), f = fract(p);
    f = f*f*(3.-2.*f);
    #define H(a) hash(mod(i+a,n)).x
    return mix(mix(H(vec2(0.,0.)),H(vec2(1.,0.)),f.x),mix(H(vec2(0.,1.)),H(vec2(1.,1.)),f.x),f.y);
}
float fbm(vec2 p, float n) { float s = 0., a = .5; for (int i=0; i<6; i++) { s += a*noise(p,n); p = p*2.+17.; n *= 2.; a *= .5; } return s; }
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
float height(vec2 uv) {
    float warp = fbm(uv*5.,5.)-.5;
    vec2 p = uv+vec2(.05,.03)*warp; // plates lie along the beam, their steps run across it
    vec2 a = plates(p*vec2(4.,9.),vec2(4.,9.),1.1), b = plates(p*vec2(13.,24.)+.3,vec2(13.,24.),1.), c = plates(p*vec2(38.,60.)+.7,vec2(38.,60.),.9);
    float h = a.x*.55+b.x*.2+c.x*.06;
    h -= .34*smoothstep(.07,.0,a.y)*smoothstep(.35,.6,noise(uv*6.,6.)+.18)+.08*smoothstep(.08,0.,b.y);
    return h+.13*(fbm(uv*24.,24.)-.5)+.05*(noise(uv*256.,256.)-.5);
}
void main() {
    vec2 uv = gl_FragCoord.xy/uRes, e = vec2(1.2/uRes.x,0.);
    float h = height(uv);
    frag = vec4(h,(height(uv-e)-height(uv+e))/(2.4/uRes.x),(height(uv-e.yx)-height(uv+e.yx))/(2.4/uRes.x),smoothstep(.12,.42,h));
}
#endif
