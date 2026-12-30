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
    vec2 bend = vec2(fbm(u+.13,vec2(6.)),fbm(u+.57,vec2(6.)))-.5;
    float oil = fbm(u+.09*bend,vec2(5.,7.)), thin = fbm(u*1.+.2*bend+.31,vec2(19.,9.));
    float mark = 0.;
    for (int i=0; i<90; i++) {
        float k = float(i), t = 6.283*hash(vec2(k,1.)), len = .02+.34*pow(hash(vec2(k,2.)),3.), w = .00035+.0007*hash(vec2(k,4.));
        vec2 p = u-vec2(hash(vec2(k,11.)),hash(vec2(k,13.))), q;
        p -= round(p);
        q = vec2(dot(p,vec2(cos(t),sin(t))),dot(p,vec2(-sin(t),cos(t))));
        q.y += .4*q.x*q.x*(hash(vec2(k,17.))-.5);
        mark = max(mark,smoothstep(w*2.,w*.4,abs(q.y))*smoothstep(len,len*.6,abs(q.x))*(.25+.75*hash(vec2(k,19.)))*smoothstep(.2,.55,vn(q*vec2(60.,1.)+k,vec2(999.))));
    }
    float pits = smoothstep(.93,.99,vn(u*310.,vec2(310.)))*smoothstep(.45,.7,fbm(u+.7,vec2(8.)));
    float wiped = fbm(u*1.+.15*bend+.77,vec2(7.,4.));
    frag = vec4(mix(oil,thin,.28),max(mark,.6*pits),wiped,vn(u*700.,vec2(700.)));
#endif
}
