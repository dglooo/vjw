// МЕРКАБА · cast glass. Every wedge is convex: the ray is followed to its real walls, twice round, once for each colour.
in vec3 vLocal, vStar, vWorld, vN, vT;
in vec2 vUv;
in vec4 vRim;
flat in int vPiece;
out vec4 frag;
// Long streaks: the glass was drawn along the wedge while it was hot.
float vein(vec3 p, vec3 n, vec3 t, float shift) {
    vec2 q = vec2(dot(p,t),dot(p,cross(n,t)));
    return texture(uVein,q*vec2(.17,.52)+vec2(.011*uTime+shift,.005*uTime)).x+.5*texture(uVein,q*vec2(.4,.3)+.37-vec2(.008*uTime,shift)).x;
}
void main() {
    float s = seam(vStar), above = vPiece%2 == 0 ? 1. : -1.;
    if (s*above < 0. || vWorld.y < uWater && uSide < 0.) discard;
    s = abs(s)*max(1.,3.6/length(uEye-vWorld));
    mat3 body = uTurn[vPiece]*uBody[1], back = transpose(body);
    if (gl_FrontFacing == (uSide > 0.)) { // the far wall of a broken wedge; the glass is the frame turned through its middle: inside out
        vec3 r = reflect(normalize(vWorld-uEye),normalize(vN));
        float w = vein(vLocal,back*normalize(vN),normalize(back*vT),0.);
        frag = vec4(studio(r)*.35+COBALT*(.05+.5*exp(-s*4.)*uHot)+mix(COBALT,ICE,w)*w*.8+vec3(.8,.93,1.)*2.2*exp(-s*26.)*uHot,1.);
        return;
    }
    vec3 V = normalize(uEye-vWorld), N = normalize(vN), d = -(back*V), n = back*N;
    float nv = max(dot(N,V),0.), fres = .04+.96*pow(1.-nv,5.);
    int beam = int(vRim.z+.5);
    vec3 T = normalize(back*vT), cut = transpose(uBody[1])*uCut, c = vec3(0.);
    for (int k=0; k<3; k++) {
        vec3 tint = vec3(k == 0,k == 1,k == 2), p = vLocal, r = refract(d,n,1./(1.43+.014*float(k)));
        float left = 1., sum = 0.;
        for (int j=0; j<3; j++) {
            float t = 1e3, u = 1e3; vec3 m = n;
            for (int i=0; i<6; i++) {
                vec4 f = i < 4 ? uFace[i] : uWall[2*beam+i-4];
                float v = dot(f.xyz,r);
                if (v < 1e-4) continue;
                float x = max((f.w-dot(f.xyz,p))/v,0.);
                if (x < t) { u = t; t = x; m = f.xyz; } else u = min(u,x);
            }
            vec3 q = p+r*t;
            float fold = (u-t)*(.3+dot(m,r)), glow = exp(-abs(dot(q,cut))*1.9);
            // The far edges burn cobalt, the veins are light focused by the casting, the seam shines through.
            sum += left*dot(tint,mix(COBALT,ICE,.5)*1.05*exp(-fold*60.)+COBALT*.2*exp(-fold*9.));
            float w = vein(q,m,T,.0022*float(k))*(.42+.9*glow);
            sum += left*dot(tint,mix(COBALT*1.1,vec3(1.15,1.4,1.6),smoothstep(.1,.42,w)))*w*(.35+4.6*w);
            sum += left*uHot*dot(tint,COBALT*.07*glow+ICE*.3*exp(-abs(dot(q,cut))*11.));
            vec3 o = refract(r,-m,1.43+.014*float(k));
            if (dot(o,o) < .01) { p = q; r = reflect(r,m); left *= .8; continue; }
            vec3 w3 = body*o, at = uTurn[vPiece]*(uBody[1]*q)+uShift[vPiece], h;
            // ponytail: a ray that leaves the wedge sees the rock and the studio, never the other glass; trace the glass pieces here too if that ever shows.
            float hit = rocks(at,w3,h);
            sum += left*dot(tint,hit < 90. ? vec3(.02,.028,.045)+vec3(.09,.1,.12)*max(dot(h,uKey),0.)+COBALT*.12*pow(1.-abs(dot(h,w3)),2.) : studio(w3)*(.22+1.9*min(w,.7)));
            break;
        }
        c += tint*sum*(1.-fres);
    }
    c.g = min(c.g,.02+1.06*c.b);
    c.r = min(c.r,.03+1.25*c.g); // the split is a hint of amber, never a rainbow
    c += studio(reflect(-V,N))*(fres*1.1+.03);
    // Its own edges: ground flat, so they hold a line of light.
    float a = min(vRim.x,vRim.y), px = fwidth(a)+1e-4;
    c += mix(COBALT,ICE,.62)*2.3*smoothstep(.012+px,.0,a)*(.55+.45*step(vRim.x,vRim.y));
    c += COBALT*.7*exp(-a*17.);
    c += uHot*(COBALT*.9*exp(-s*4.)+(COBALT*1.4+ICE*.6)*smoothstep(.03,.0,s));
    frag = vec4(sane(c),1.);
}
