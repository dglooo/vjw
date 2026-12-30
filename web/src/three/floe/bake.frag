// ПОДО ЛЬДОМ · the grain of the ice, drawn once, repeats without a seam: clouds, veins, broken cells, fine frost.
precision highp float;
precision highp int;
uniform vec2 uRes;
layout(location=0) out vec4 outColor;
uint mixer(uint n) { n = (n^(n>>15u))*2246822519u; n = (n^(n>>13u))*3266489917u; return n^(n>>16u); }
vec2 dice(ivec2 p, int per, uint seed) {
    p = (p%per+per)%per;
    uint n = mixer(uint(p.x)*73856093u^uint(p.y)*19349663u^seed*83492791u);
    return vec2(float(n&65535u),float(n>>16u))/65535.;
}
float wave(vec2 x, int per, uint seed) {
    ivec2 i = ivec2(floor(x));
    vec2 f = fract(x), u = f*f*f*(f*(f*6.-15.)+10.);
    float a = dot(dice(i,per,seed)-.5,f), b = dot(dice(i+ivec2(1,0),per,seed)-.5,f-vec2(1.,0.)), c = dot(dice(i+ivec2(0,1),per,seed)-.5,f-vec2(0.,1.)), d = dot(dice(i+1,per,seed)-.5,f-1.);
    return 2.4*mix(mix(a,b,u.x),mix(c,d,u.x),u.y);
}
float cells(vec2 x, int per, uint seed) {
    ivec2 i = ivec2(floor(x));
    vec2 f = fract(x);
    float a = 9., b = 9.;
    for (int j = 0; j < 9; j++) {
        ivec2 o = ivec2(j%3-1,j/3-1);
        float d = length(vec2(o)+dice(i+o,per,seed)-f);
        if (d < a) { b = a; a = d; } else b = min(b,d);
    }
    return b-a;
}
/** Planes of a fracture: every cell is one flat ramp with its own fall, and has a number. */
vec2 chip(vec2 x, int per, uint seed) {
    ivec2 i = ivec2(floor(x)), own = i;
    vec2 f = fract(x), to = vec2(0.);
    float a = 9.;
    for (int j = 0; j < 9; j++) {
        ivec2 o = ivec2(j%3-1,j/3-1);
        vec2 q = vec2(o)+dice(i+o,per,seed)-f;
        if (dot(q,q) < a) { a = dot(q,q); own = i+o; to = q; }
    }
    vec2 r = dice(own,per,seed+9u);
    return vec2(clamp(.5-.7*dot(to,vec2(cos(6.283*r.x),sin(6.283*r.x))),0.,1.),r.y);
}
void main() {
    vec2 uv = gl_FragCoord.xy/uRes;
#ifdef CHIP
    vec2 tear = .06*vec2(wave(uv*24.,24,63u),wave(uv*24.+3.5,24,64u))+.16*vec2(wave(uv*9.,9,65u),wave(uv*9.+3.5,9,66u));
    outColor = vec4(chip(uv*6.+tear,6,81u),chip(uv*17.+tear*2.,17,82u));
#else
    float clouds = 0., veins = 0., frost = 0., k = .5, rest = 1.;
    for (int o = 0; o < 6; o++) {
        int per = 4<<o;
        clouds += k*wave(uv*float(per)+float(o)*.37,per,uint(o)+1u);
        float r = 1.-abs(wave(uv*float(per)+.5,per,uint(o)+21u));
        r *= r*r;
        veins += k*r*rest;
        rest = clamp(r*1.6,0.,1.);
        if (o < 4) frost += k*wave(uv*float(32<<o),32<<o,uint(o)+41u);
        k *= .5;
    }
    vec2 bend = .5+vec2(wave(uv*8.,8,61u),wave(uv*8.+3.5,8,62u));
    float broken = min(cells(uv*7.+bend*.5,7,71u),.45+.8*cells(uv*19.+bend,19,72u));
    outColor = vec4(clamp(.5+1.15*clouds,0.,1.),clamp(veins*1.25,0.,1.),clamp(broken,0.,1.),clamp(.5+1.4*frost,0.,1.));
#endif
}
