// Two squares of old plaster, baked once: swells, cracks and flaked patches; and (SAND) sand, streaks and pores drawn out by the trowel.
// They repeat without a seam. First pass: height and tone. Second (SLOPE): slopes, height and tone in one sample.
precision highp float;
precision highp int;
uniform vec2 uRes;
out vec4 frag;
#ifdef SLOPE
uniform highp sampler2D uHeight;
vec2 at(int x, int y) { ivec2 n = ivec2(uRes); return texelFetch(uHeight,(ivec2(gl_FragCoord.xy)+ivec2(x,y)+n)%n,0).xy; }
void main() { frag = vec4((at(1,0).x-at(-1,0).x)*uRes.x*.5,(at(0,1).x-at(0,-1).x)*uRes.y*.5,at(0,0)); }
#else
// pcg4d, Mark Jarzynski and Marc Olano, https://jcgt.org/published/0009/03/02
vec4 rnd(ivec2 i, int period, uint seed) {
    uvec4 v = uvec4(uvec2((i%period+period)%period),seed,seed*31u+7u);
    v = v*1664525u+1013904223u;
    v.x += v.y*v.w; v.y += v.z*v.x; v.z += v.x*v.y; v.w += v.y*v.z;
    v ^= v >> 16u;
    v.x += v.y*v.w; v.y += v.z*v.x; v.z += v.x*v.y; v.w += v.y*v.z;
    return vec4(v)/4294967295.;
}
float vn(vec2 uv, int n, uint seed) {
    vec2 p = uv*float(n), f = fract(p);
    ivec2 i = ivec2(floor(p));
    f = f*f*f*(f*(f*6.-15.)+10.);
    return mix(mix(rnd(i,n,seed).x,rnd(i+ivec2(1,0),n,seed).x,f.x),mix(rnd(i+ivec2(0,1),n,seed).x,rnd(i+1,n,seed).x,f.x),f.y);
}
float fbm(vec2 uv, int n, uint seed) {
    float s = 0., a = .5;
    for (int i=0; i<5; i++) { s += a*vn(uv,n,seed+uint(i)); n *= 2; a *= .5; }
    return s/.96875;
}
// How far the nearest seam between two cells is, and the lot of that seam (after Inigo Quilez, "Voronoi borders",
// https://iquilezles.org/articles/voronoilines, MIT).
vec2 seam(vec2 uv, int n, uint seed) {
    vec2 p = uv*float(n), f = fract(p), near = vec2(0.);
    ivec2 i = ivec2(floor(p)), who = ivec2(0);
    float best = 9.;
    for (int y=-1; y<=1; y++) for (int x=-1; x<=1; x++) {
        vec2 r = vec2(x,y)+rnd(i+ivec2(x,y),n,seed).xy-f;
        if (dot(r,r) < best) { best = dot(r,r); near = r; who = ivec2(x,y); }
    }
    vec2 e = vec2(9.,0.);
    for (int y=-2; y<=2; y++) for (int x=-2; x<=2; x++) {
        ivec2 o = who+ivec2(x,y);
        vec4 q = rnd(i+o,n,seed);
        vec2 r = vec2(o)+q.xy-f;
        if (dot(near-r,near-r) < 1e-5) continue;
        float d = dot(.5*(near+r),normalize(r-near));
        if (d < e.x) e = vec2(d,fract(q.z+rnd(i+who,n,seed).z));
    }
    return e;
}
float pores(vec2 uv, int n, uint seed, float share, float size) {
    vec2 p = uv*float(n), f = fract(p);
    ivec2 i = ivec2(floor(p));
    float h = 0.;
    for (int y=-1; y<=1; y++) for (int x=-1; x<=1; x++) {
        vec4 q = rnd(i+ivec2(x,y),n,seed), k = rnd(i+ivec2(x,y),n,seed+99u);
        if (k.x > share) continue;
        vec2 d = vec2(x,y)+.2+.6*q.xy-f;
        float a = (q.z-.5)*.9, r = size*(.35+.65*q.w*q.w);
        d = mat2(cos(a),-sin(a),sin(a),cos(a))*d/vec2(1.+2.2*k.y,1.);
        h = max(h,(1.-smoothstep(.45*r,r,length(d)))*(.4+.6*k.z));
    }
    return h;
}
#ifdef SAND
void main() {
    vec2 uv = gl_FragCoord.xy/uRes, w = vec2(fbm(uv,6,11u),fbm(uv,6,23u))-.5;
    float sand = .6*vn(uv,170,41u)+.4*vn(uv,360,43u), streak = vn(uv+w*.03,60,47u);
    float hole = max(pores(uv,9,101u,.3,.24),max(pores(uv,24,103u,.36,.3),.5*pores(uv,60,107u,.34,.34)));
    float h = .8+.13*(sand-.5)+.1*(streak-.5)-.7*hole, tone = (.97+.08*(sand-.5))*(1.-.35*hole);
    frag = vec4(clamp(h,0.,1.),tone,0.,1.);
}
#else
void main() {
    vec2 uv = gl_FragCoord.xy/uRes, w = vec2(fbm(uv,6,11u),fbm(uv,6,23u))-.5, fine = vec2(vn(uv,90,5u),vn(uv,90,6u))-.5;
    float swell = fbm(uv,3,31u);
    // Few seams really broke. Where they did they are wide, thin out and end.
    vec2 a = seam(uv+.09*w+.005*fine,4,3u), b = seam(uv+.07*w.yx+.004*fine.yx,11,7u);
    float where = fbm(uv,5,61u), big = step(a.y,.55)*smoothstep(.44,.56,where), hair = step(b.y,.26)*smoothstep(.53,.64,fbm(uv,7,67u));
    float gap = big*(1.-smoothstep(.0,.034*(.35+1.3*vn(uv,37,71u)),a.x)), thin = hair*(1.-smoothstep(.0,.03,b.x));
    float lip = big*(1.-smoothstep(.02,.13,a.x))*(.4+.6*vn(uv,60,73u)); // the edges of a crack crumble
    // Where the skin came off the bed below is coarse.
    float off = fbm(uv+.02*fine,5,83u), patch_ = smoothstep(.605,.617,off), bed = fbm(uv,48,89u);
    float h = .74+.22*(swell-.5)-patch_*(.13+.2*(.62-bed))-.1*lip*(.3+bed);
    h = mix(h,.05+.12*bed,gap)-.28*thin;
    float tone = .95+.2*(fbm(uv,4,127u)-.5);
    tone *= (1.-.6*gap-.35*thin)*mix(1.,.8+.3*bed,patch_);
    frag = vec4(clamp(h,0.,1.),tone,0.,1.);
}
#endif
#endif
