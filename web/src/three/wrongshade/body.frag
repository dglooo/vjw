precision highp float;
flat in vec3 vEye, vLow, vHigh, vPivot;
flat in vec4 vAt, vTurn;
flat in vec2 vPart;
in vec3 vRay;
uniform vec3 uSeeds[CELLS];
uniform vec2 uRes;
uniform float uBounce, uDay;
out vec4 frag;
vec3 turn(vec4 q, vec3 v) { return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
float lump(vec3 p) { return .56*textureLod(uStone,p,0.).x+.29*textureLod(uStone,p*2.13,0.).y+.15*textureLod(uStone,p*4.7,0.).z; }
float crackAt(float s, float w) { return 1.-smoothstep(0.,w,abs(s)); }
// The solids before time went over them. Chips, cracks and flakes only ever take away.
float body(vec3 p) {
    if (vPart.x < .5) {
        vec3 q = abs(p)-1.;
        float d = max(q.x,max(q.y,q.z));
        if (d > .25) return d;
        float e = max(q.x+q.y,max(q.y+q.z,q.x+q.z))*.7071;
        if (e < -.2) return d;
        float r = lump(p*.22), bite = max(0.,1.-length((p-vec3(1.,-1.,1.))*vec3(3.8,3.4,1.8))-2.2*(r-.5)), w = .002+.012*smoothstep(.52,.7,r)+.05*sqrt(bite);
        return max(d,e+w+(lump(p*1.7)-.5)*.03*smoothstep(.004,.03,w));
    }
    if (vPart.x < 1.5) {
        float r = length(p.xz), side = r*.9723+(p.y-1.)*.2337, base = -1.-p.y, d = max(side,base);
        if (d > .2) return d;
        float n = lump(p*.14+.21), w = .005+.05*smoothstep(.5,.66,n);
        d = max(d,(side+base)*.7071+w);
        float s = dot(p,normalize(vec3(-.45,1.,.35)))-.02+.5*(lump(p*.1+.7)-.5), t = dot(p,normalize(vec3(.3,.9,.6)))+.46+.55*(lump(p*.11+.13)-.5);
        return d+.028*crackAt(s,.017)*smoothstep(.35,.5,lump(p*.05+.3))+.02*crackAt(t,.012);
    }
    float d = length(p)-1.;
    if (d > .2) return d;
    float n = lump(p*.13+.4), off = n+.34*dot(p,normalize(vec3(.2,-.9,.55)))-.05*p.x;
    d += .034*smoothstep(.735,.745,off)*(.55+.9*lump(p*.5));
    float s = dot(p,normalize(vec3(.75,.3,-.1)))+.3+.42*(lump(p*.12+.9)-.5), t = dot(p,normalize(vec3(.5,-.75,.2)))-.02+.4*(lump(p*.14+.55)-.5);
    return d+.024*crackAt(s,.016)*smoothstep(-.35,.1,p.y+.4*p.z)+.018*crackAt(t,.011)*smoothstep(.2,-.2,p.x);
}
float inner; // > 0 where the surface is a fresh break
float map(vec3 p) {
    inner = 0.;
    if (vPart.y < -.5) return body(p);
    int me = int(vPart.y+.5);
    float c = -9.;
    vec3 reach = vPart.x > .5 && vPart.x < 1.5 ? vec3(.56,1.,.56) : vec3(1.), own = uSeeds[me]*reach;
    for (int j=0; j<CELLS; j++) if (j != me) {
        vec3 o = uSeeds[j]*reach;
        c = max(c,dot(p-.5*(o+own),normalize(o-own)));
    }
    if (c > .15) return c-.04; // far from this piece: no need to know what the stone looks like here
    if (c > -.1) c += .012+.1*(lump(p*.23+.31*vPart.y)-.42);
    float d = body(p);
    inner = step(d,c);
    return max(d,c);
}
void main() {
    float len = length(vRay), px = 2.*uTan.y/uRes.y;
    vec3 rd = vRay/len, k = 1./rd, a = (vLow-vEye)*k, b = (vHigh-vEye)*k, lo = min(a,b), hi = max(a,b);
    float t = max(0.,max(lo.x,max(lo.y,lo.z))), end = min(hi.x,min(hi.y,hi.z)), d = 1.;
    for (int i=0; i<STEPS && t<end; i++) {
        d = map(vEye+rd*t);
        if (d < .6*px*t+2e-4) break;
        t += d*.82;
    }
    if (t >= end || d > .02) discard;
    vec3 p = vEye+rd*t, n = vec3(0.);
    float h = max(1.2*px*t,.0025), fresh = inner;
    for (int i=0; i<4; i++) { vec3 e = .5773*(2.*vec3((i+3)>>1&1,i>>1&1,i&1)-1.); n += e*map(p+e*h); }
    n = normalize(n);
    vec3 l = turn(vec4(-vTurn.xyz,vTurn.w),uSun);
    float up = dot(n,l), own = 1.;
    if (up > 0.) for (float s=.02; s<.42; s*=1.7) own = min(own,9.*map(p+n*.006+l*s)/s);
    float nook = clamp(.35+.65*min(map(p+n*.05)/.05,map(p+n*.14)/.14),0.,1.);
    // The plaster itself, laid on from three sides.
    vec3 w = pow(abs(n),vec3(8.)), at = p*vAt.w+17.*vPart.x, slope = vec3(0.);
    w /= w.x+w.y+w.z;
    float lod = log2(max(1.,px*t*vAt.w*2048./9.)), tone = 0., high = 0.;
    for (int i=0; i<3; i++) if (w[i] > .02) {
        vec2 q = i == 0 ? at.zy : i == 1 ? at.xz : at.xy;
        vec4 g = textureLod(uPlaster,q/9.,lod), f = textureLod(uSand,q.yx/2.3+.37,lod+1.);
        vec2 s = ((.3+.5*fresh)*g.xy*COARSE/9.+1.2*f.yx*FINE/2.3)*w[i];
        slope += i == 0 ? vec3(0.,s.y,s.x) : i == 1 ? vec3(s.x,0.,s.y) : vec3(s,0.);
        tone += w[i]*g.w*f.w;
    }
    vec3 m = normalize(n-(1.+fresh)*(slope-n*dot(n,slope)));
    vec3 P = vAt.xyz+turn(vTurn,p-vPivot)*vAt.w, N = turn(vTurn,m);
    float z = dot(P-uEyeAt,uLook[2]), sun = sunlight(P+.02*N,vPart.x);
    // The lit hall throws some light back at the sides, less from below.
    sun *= smoothstep(-.02,.1,up);
    float back = mix(.32,.58,1.-abs(N.y))+.5*max(0.,N.y);
    tone *= mix(1.,1.12,fresh);
    frag = seen(tone*(max(dot(m,l),0.)*sun*clamp(own,0.,1.)*1.06*uDay+nook*uBounce*back),2.2*tone*nook*warm(P,N),z);
    gl_FragDepth = depthOf(z);
}
