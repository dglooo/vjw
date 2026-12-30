// ЖИДКИЙ КУБ · the mass of metal: a solid with sharp edges, the wound in one face, ropes on smooth curves, thin sheets hanging between them.
const int LAST = NODES-1, ROW = NODES+2;
uniform vec4 uKnot[ROPES*ROW], uBall[ROPES], uWeb[ROPES]; // node + radius, one more at both ends · the ball around a rope · sheet to the rope before: reach, thickness, folds, sag
uniform vec4 uHalf, uPit, uDent; // half sizes + kind of solid · middle of the wound + radius · its normal + depth
uniform vec4 uRing; // waves of the struck face: height, phase; swell of the faces; bevel
uniform float uBead, uFlow;
uniform vec2 uRise; // how high it stands in the water, which way the stairs climb

float smin(float a, float b, float k) {
    float h = max(k-abs(a-b),0.)/k;
    return min(a,b)-h*h*k*.25;
}
float slab(vec3 q, vec3 h, float r) {
    q = abs(q)-h+r;
    return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r;
}
float solid(vec3 p) {
    p = vec3(p.x*uRise.y,p.y-uRise.x,p.z);
    vec3 h = uHalf.xyz, q = p-vec3(0.,h.y,0.);
    float r = uRing.w;
    int kind = int(uHalf.w);
    if (kind == 1) { // pyramid
        vec2 n = normalize(vec2(2.*h.y,h.x));
        vec3 a = abs(q);
        float x = dot(vec2(a.x,q.y-h.y),n), z = dot(vec2(a.z,q.y-h.y),n);
        return -smin(smin(-x,-z,3.*r),q.y+h.y,3.*r);
    }
    if (kind == 2) { // frame
        vec2 a = abs(q.xy)-h.xy;
        float m = max(a.x,a.y);
        return -smin(-max(m,-m-h.z),h.z-abs(q.z),3.*r);
    }
    if (kind == 3) { // stairs of cubes
        float d = 9.;
        for (int i = 0; i < 4; i++) {
            float s = .3+.17*float(i);
            d = min(d,slab(p-vec3(h.x*(float(i)-1.5)+.17*float(i*i)*.25,s,.16*float(i&1)),vec3(s),r));
        }
        return d;
    }
    vec3 s = max(1.-q*q/(h*h),0.);
    vec3 w = p-vec3(uPit.x*uRise.y,uPit.yz);
    float wave = uRing.x*sin(9.*length(w)-uRing.y)*exp(-1.1*length(w));
    h += uRing.z*vec3(s.y*s.z,s.x*s.z,s.x*s.y)+wave*abs(uDent.xyz)*vec3(s.y*s.z,s.x*s.z,s.x*s.y);
    return slab(q,h,min(r,min(h.x,min(h.y,h.z))));
}
/** Rope j at s = 0…LAST: c = place and radius, e = the way it runs. A smooth curve through the middles between the nodes. */
void curve(int j, float s, out vec4 c, out vec3 e) {
    int i = int(s+.5), o = j*ROW+1+i;
    float w = s-float(i)+.5;
    vec4 B = uKnot[o], l = mix(.5*(uKnot[o-1]+B),B,w), r = mix(B,.5*(B+uKnot[o+1]),w);
    c = mix(l,r,w);
    e = 2.*(r.xyz-l.xyz);
}
/** Which s of the broken line through the nodes is nearest to p. With `web`, of the line in the middle between this rope and the one before. */
float seek(int j, vec3 p, bool web) {
    int o = j*ROW+1;
    float near = 1e9, s = 0.;
    vec3 a = web ? .5*(uKnot[o].xyz+uKnot[o-ROW].xyz) : uKnot[o].xyz;
    for (int i = 0; i < LAST; i++) {
        o++;
        vec3 b = web ? .5*(uKnot[o].xyz+uKnot[o-ROW].xyz) : uKnot[o].xyz, l = b-a, q = p-a;
        float h = clamp(dot(q,l)/(dot(l,l)+1e-9),0.,1.);
        q -= l*h;
        float d = dot(q,q);
        if (d < near) {
            near = d;
            s = float(i)+h;
        }
        a = b;
    }
    return s;
}
float rope(int j, vec3 p, bool fine, out float k) {
    vec4 c;
    vec3 e;
    float s = seek(j,p,false);
    curve(j,s,c,e);
    if (fine) {
        s = clamp(s+clamp(dot(p-c.xyz,e)/(dot(e,e)+1e-9),-.6,.6),0.,float(LAST));
        curve(j,s,c,e);
    }
    vec3 q = p-c.xyz;
    float far = length(q), r = c.w, id = float(j);
    k = clamp(1.7*r,.012,.17);
    if (fine && j > 0 && far < 3.*r+.1) {
        // Folds run along it, beads form where it is thin.
        vec3 x = normalize(cross(e,vec3(.31,.87,.38))), y = normalize(cross(e,x));
        float a = atan(dot(q,y),dot(q,x)), thin = smoothstep(.055,.018,r);
        r *= 1.+uBead*smoothstep(.6,2.,s)*(.05+.36*thin)*sin(s*5.2+id*2.1-uFlow*.6+.8*sin(s*1.7+id))+smoothstep(.2,1.4,s)*smoothstep(float(LAST),float(LAST)-1.8,s)*(1.-.7*thin)*(.13*cos(2.*a+s*1.1+id)+.085*cos(3.*a-s*1.9+id*2.)+.05*cos(7.*a+s*.8));
    }
    return far-r;
}
/** The sheet between rope j-1 and rope j: straight threads from one to the other, folded, thick along its free edge. */
float sheet(vec3 p, int j, bool fine) {
    vec4 web = uWeb[j], a, b;
    vec3 ea, eb, e, l, q, fall;
    float t = .5, s = seek(j,p,true), id = float(j);
    for (int k = 0; k < (fine ? 3 : 2); k++) {
        if (k > 0) s = clamp(s+clamp(dot(q,e)/(dot(e,e)+1e-9),-.8,.8),0.,float(LAST));
        curve(j-1,s,a,ea);
        curve(j,s,b,eb);
        l = b.xyz-a.xyz;
        // What hangs on the edge stays in the plane of the face and only leaves it near the rope.
        fall = web.w == 0. ? uDent.xyz*max(dot(l,uDent.xyz),0.) : vec3(0.);
        t = clamp(dot(p-a.xyz+fall*(t-t*t*t*t),l)/(dot(l,l)+1e-6),0.,1.);
        t = clamp(dot(p-a.xyz+fall*(t-t*t*t*t),l)/(dot(l,l)+1e-6),0.,1.);
        q = p-a.xyz-l*t+fall*(t-t*t*t*t);
        e = mix(ea,eb,t);
    }
    float gap = length(l), arch = 4.*t*(1.-t), rim = web.x-.8*arch+.25*sin(t*13.+id*2.+uFlow*.3)*arch, ends = abs(2.*s/float(LAST)-1.);
    float fold = gap*arch*smoothstep(-.1,1.4,rim-s)*(web.w+web.z*(.3+.9*ends*ends)*(sin(t*11.+id+.9*sin(s*.8+id)+uFlow*.2)+.6*sin(t*24.-s*.7+id*3.)));
    float thick = web.y*(1.+2.2*smoothstep(.55,.05,rim-s))*(1.-.4*arch), h = dot(q,normalize(cross(l-fall*(1.-4.*t*t*t),e)+1e-6)), over = max(s-rim,0.)*length(e);
    return sqrt(max(dot(q,q)-h*h,0.)+(h-fold)*(h-fold)+over*over)-thick;
}
/** The solid with its wound. */
float torn(vec3 p) {
    float d = solid(p);
    if (uDent.w > .004) {
        vec3 w = p-uPit.xyz;
        float n = dot(w,uDent.xyz);
        w -= n*uDent.xyz;
        float r = length(w)/uPit.w*(1.+.13*sin(5.*w.x+4.*w.z+2.)*sin(4.*w.y+1.)+.05*sin(11.*(w.x-w.z)+uFlow*.2)*sin(9.*w.y));
        d = -smin(-d,(length(vec2(r,n/uDent.w))-1.)*min(uPit.w,uDent.w),.05);
    }
    return d;
}
/** The whole mass at p. `who`: a bit for every rope that matters here, twelve bits higher the sheet it carries. */
float map(vec3 p, int who) {
    float d = torn(p), k;
    for (int j = 0; j < ROPES; j++) {
        if ((who>>j&1) == 1) {
            float r = rope(j,p,true,k);
            d = smin(d,r,k);
        }
        if ((who>>(j+12)&1) == 1) d = smin(d,sheet(p,j,true),.028);
    }
    return d;
}
