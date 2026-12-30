// Baked once, both repeat. Machined tops: oil, scratches, wiped places, grain. Sides: fine and broad streaks, scale, runs of oil.
precision highp float;
uniform vec2 uRes;
out vec4 frag;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p, vec2 per) {
    vec2 i = floor(p), f = fract(p);
    f = f*f*(3.-2.*f);
    return mix(mix(hash(mod(i,per)),hash(mod(i+vec2(1.,0.),per)),f.x),mix(hash(mod(i+vec2(0.,1.),per)),hash(mod(i+1.,per)),f.x),f.y);
}
float fbm(vec2 u, vec2 per) {
    float s = 0., a = .5;
    for (int i=0; i<5; i++) { s += a*vn(u*per+float(i)*7.3*0.,per); per *= 2.; a *= .5; }
    return s/.97;
}
void main() {
    vec2 u = gl_FragCoord.xy/uRes;
#ifdef SIDE
    float fine = .6*vn(u*vec2(420.,5.),vec2(420.,5.))+.4*vn(u*vec2(170.,3.)+9.,vec2(170.,3.));
    float broad = fbm(u,vec2(26.,2.));
    float scale = fbm(u+.3,vec2(9.,14.));
    float run = 0.;
    for (int i=0; i<34; i++) { // a run of oil: narrow, it wanders a little and thins out downwards
        float k = float(i), x = hash(vec2(k,3.)), top = hash(vec2(k,5.)), len = .15+.6*hash(vec2(k,7.)), w = .0025+.009*hash(vec2(k,9.));
        float y = fract(top-u.y), d = abs(fract(u.x-x-.006*sin(y*31.+k)+.5)-.5);
        run = max(run,smoothstep(w,w*.35,d)*smoothstep(len,len*.5,y)*smoothstep(0.,.01,y));
    }
    frag = vec4(fine,broad,scale,run);
#else
    vec2 bend = vec2(fbm(u+.13,vec2(9.)),fbm(u+.57,vec2(9.)))-.5;
    // Oil that has run one way and dried in rags, with drops beside it.
    float oil = fbm(u+.16*bend,vec2(5.,17.)), rags = fbm(u+.05*bend+.31,vec2(31.,47.)), bead = 0.;
    vec2 g = u*46., at = floor(g);
    for (int j=-1; j<2; j++) for (int i=-1; i<2; i++) {
        vec2 c = mod(at+vec2(i,j),46.), w = at+vec2(i,j)+.2+.6*vec2(hash(c),hash(c+7.))-g;
        bead = max(bead,step(.72,hash(c+3.))*smoothstep(.32*hash(c+11.)+.05,0.,length(w)));
    }
    // Scratches in three sizes, from everywhere to everywhere; most of them are faint.
    float mark = 0.;
    for (int n=0; n<3; n++) for (int i=0; i<90; i++) {
        float k = float(i+100*n), big = float(n+1), t = 6.283*hash(vec2(k,1.)), len = .03+.4*pow(hash(vec2(k,2.)),3.), w = big*(.0003+.00045*hash(vec2(k,4.)));
        vec2 p = fract(u*big)-vec2(hash(vec2(k,11.)),hash(vec2(k,13.))), q;
        p -= round(p);
        q = vec2(dot(p,vec2(cos(t),sin(t))),dot(p,vec2(-sin(t),cos(t))));
        q.y += .5*q.x*q.x*(hash(vec2(k,17.))-.5);
        mark = max(mark,smoothstep(w*2.,w*.4,abs(q.y))*smoothstep(len,len*.5,abs(q.x))*(.12+.88*pow(hash(vec2(k,19.)),2.))*smoothstep(.2,.55,vn(q*vec2(60.,1.)+k,vec2(999.))));
    }
    float pits = smoothstep(.93,.99,vn(u*310.,vec2(310.)))*smoothstep(.45,.7,fbm(u+.7,vec2(8.)));
    float wiped = fbm(u*1.+.15*bend+.77,vec2(7.,4.));
    frag = vec4(max(mix(oil,rags,.46),.75*bead*smoothstep(.38,.5,oil)),max(mark,.6*pits),wiped,vn(u*700.,vec2(700.)));
#endif
}
