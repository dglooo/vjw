// РАЗРЯД · baked once: one tile of beaten, scraped and burnt metal.
precision highp float;
precision highp int;
uniform sampler2D uNoise;
uniform vec2 uRes;
layout(location=0) out vec4 stuff; // height, scratches, flaking, stains
layout(location=1) out vec4 slope; // of the height, of the scratches
vec4 at(vec2 i, vec2 per, int s) { return texelFetch(uNoise,(ivec2(mod(i,per))+ivec2(s*37,s*91))&255,0); }
vec4 vn(vec2 p, vec2 per, int s) {
    vec2 i = floor(p), f = fract(p);
    f = f*f*f*(f*(f*6.-15.)+10.);
    return mix(mix(at(i,per,s),at(i+vec2(1.,0.),per,s),f.x),mix(at(i+vec2(0.,1.),per,s),at(i+1.,per,s),f.x),f.y);
}
float fbm(vec2 p, float f, int s) {
    float v = 0., a = .5;
    for (int i=0; i<6; i++, f*=2., a*=.52) v += a*(vn(p*f,vec2(f),s+i).x-.5);
    return v;
}
float pits(vec2 p, float f, int s) {
    vec2 q = p*f, i = floor(q), w = fract(q);
    float d = 0.;
    for (int y=-1; y<2; y++) for (int x=-1; x<2; x++) {
        vec4 h = at(i+vec2(x,y),vec2(f),s);
        float r = .08+.42*h.z*h.z*h.z;
        d = max(d,step(.45,h.w)*smoothstep(r,r*.35,length(vec2(x,y)+h.xy-w))*(.3+.7*h.z));
    }
    return d;
}
/** Long fine scores in one direction, one to a row. Whole-number directions keep the tile closed. */
float scores(vec2 p, vec2 m, vec2 f, int s) {
    vec2 q = vec2(m.x*p.x+m.y*p.y,m.x*p.y-m.y*p.x);
    q.y += .012*(vn(q*3.,vec2(3.),s+5).x-.5);
    float y = q.y*f.y, row = floor(y);
    vec4 h = at(vec2(row,7.),vec2(f.y,64.),s);
    float d = (fract(y)-.25-.5*h.x)/(f.y*length(m))*uRes.x/(1.5+1.3*h.w), on = vn(vec2(q.x*f.x*2.,row),vec2(f.x*2.,f.y),s+1).y;
    return exp(-d*d)*smoothstep(.62,.95,on)*(.08+.92*h.z*h.z*h.z);
}
vec4 metal(vec2 p) {
    vec2 w = p+.02*(vn(p*7.,vec2(7.),60).xy-.5);
    float dents = .9*fbm(w,3.,1)-.2*pits(w,7.,20)-.13*pits(w,19.,21)-.05*pits(p,47.,22);
    float s = max(max(scores(p,vec2(1.,0.),vec2(3.,44.),30),scores(p,vec2(2.,1.),vec2(2.,20.),33)),max(scores(p,vec2(1.,-2.),vec2(2.,20.),36),.8*scores(p,vec2(3.,-1.),vec2(2.,12.),39)));
    float fine = max(scores(p,vec2(0.,1.),vec2(5.,64.),42),scores(p,vec2(1.,1.),vec2(3.,24.),45));
    float flake = fbm(w+.09*fbm(p,5.,48),4.,50), stain = fbm(w,2.,54)+.4*fbm(p,19.,57);
    return vec4(dents,max(s,.55*fine),flake,stain);
}
void main() {
    vec2 p = gl_FragCoord.xy/uRes;
    float e = 1./uRes.x;
    vec4 m = metal(p), x = metal(p+vec2(e,0.)), y = metal(p+vec2(0.,e));
    stuff = vec4(m.xyz*vec3(.5,1.,1.)+vec3(.5,0.,.5),m.w+.5);
    slope = vec4(vec2(x.x-m.x,y.x-m.x)/e*.05,vec2(x.y-m.y,y.y-m.y)/e*.004);
}
