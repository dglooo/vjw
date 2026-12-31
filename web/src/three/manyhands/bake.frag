// МНОГОРУКОСТЬ · the stuff of the sun, once, without seams: r clouds, g threads, b granules, a fine grain.
precision highp float;
uniform vec2 uRes;
layout(location=0) out vec4 frag;
vec2 hash(vec2 p) { vec3 q = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q += dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
float wave(vec2 p, float n, float s) {
    vec2 i = floor(p), f = p-i, u = f*f*f*(f*(f*6.-15.)+10.);
    vec4 r;
    for (int k=0; k<4; k++) { vec2 o = vec2(k%2,k/2); r[k] = dot(normalize(hash(mod(i+o,n)+s*31.7)-.5+1e-4),f-o); }
    return mix(mix(r.x,r.y,u.x),mix(r.z,r.w,u.x),u.y)*1.45;
}
void main() {
    vec2 p = gl_FragCoord.xy/uRes;
    float a = 0., b = 0., g = .5, n = 4., c = 0., w = 1.;
    vec2 q = p+.03*vec2(wave(p*5.,5.,8.),wave(p*5.,5.,9.));
    for (int i=0; i<7; i++) {
        a += g*wave(p*n,n,1.+float(i));
        float t = 1.-abs(wave(q*n*1.5,n*1.5,20.+float(i)));
        t *= t*t;
        b += g*t*w;
        w = clamp(t*1.6,0.,1.);
        c += g*wave(p*n*8.,n*8.,40.+float(i));
        g *= .56;
        n *= 2.;
    }
    float cell = 9., N = 44.;
    vec2 at = q*N, i = floor(at);
    for (int y=-1; y<2; y++) for (int x=-1; x<2; x++) { vec2 o = i+vec2(x,y); cell = min(cell,length(at-o-.15-.7*hash(mod(o,N)+5.))); }
    frag = vec4(.5+.62*a,b*.78,clamp(1.-cell,0.,1.),.5+.6*c);
}
