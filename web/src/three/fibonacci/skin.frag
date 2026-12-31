precision highp float;
// Crystal, baked once and tiled: plates that catch light, cracks between them, growth lines, slow clouds.
uniform vec2 uRes;
out vec4 frag;
vec2 hash(vec2 p) { vec3 q = fract(p.xyx*vec3(.1031,.103,.0973)); q += dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
float soft(vec2 p, vec2 n) {
    vec2 i = floor(p), f = fract(p);
    f = f*f*(3.-2.*f);
    return mix(mix(hash(mod(i,n)).x,hash(mod(i+vec2(1.,0.),n)).x,f.x),mix(hash(mod(i+vec2(0.,1.),n)).x,hash(mod(i+1.,n)).x,f.x),f.y);
}
vec3 plates(vec2 p, vec2 n, float seed) { // value of the plate, distance to its edge, tilt across it
    vec2 i = floor(p), f = fract(p), near = vec2(0.), id = vec2(0.);
    float best = 9., edge = 9.;
    for (int y=-1; y<=1; y++) for (int x=-1; x<=1; x++) {
        vec2 g = vec2(x,y), c = mod(i+g,n)+seed, r = g+hash(c)-f;
        float d = dot(r,r);
        if (d < best) { best = d; near = r; id = c; }
    }
    for (int y=-2; y<=2; y++) for (int x=-2; x<=2; x++) {
        vec2 g = vec2(x,y), r = g+hash(mod(i+g,n)+seed)-f;
        if (dot(r-near,r-near) > 1e-5) edge = min(edge,dot(.5*(near+r),normalize(r-near)));
    }
    vec2 h = hash(id+17.);
    return vec3(h.x,edge,dot(near,vec2(h.y-.5,h.x-.5)));
}
void main() {
    vec2 uv = gl_FragCoord.xy/uRes, w = vec2(soft(uv*4.,vec2(4.)),soft(uv*4.+9.,vec2(4.)))-.5;
    vec3 a = plates(uv*vec2(3.,7.)+w*.5,vec2(3.,7.),0.), b = plates(uv*vec2(9.,14.)+w*1.2,vec2(9.,14.),40.);
    float cloud = .55*soft(uv*5.,vec2(5.))+.3*soft(uv*11.,vec2(11.))+.15*soft(uv*27.,vec2(27.));
    float crack = .9*smoothstep(.035,.0,a.y)+.65*smoothstep(.05,.0,b.y)*smoothstep(.45,.7,soft(uv*6.+3.,vec2(6.)));
    crack += .5*smoothstep(.05,.0,abs(soft(uv*vec2(8.,20.)+w*3.,vec2(8.,20.))-.5))*soft(uv*9.,vec2(9.));
    float line = 0., k = 1.;
    for (int o=0; o<5; o++) { vec2 n = vec2(2.+float(o),44.*k); line += (soft(uv*n+vec2(0.,w.x*1.5),n)-.5)/sqrt(k); k *= 2.; }
    frag = vec4(clamp(a.x+1.1*a.z+.35*(b.x-.5),0.,1.),clamp(crack,0.,1.),clamp(.5+.62*line,0.,1.),cloud);
}
