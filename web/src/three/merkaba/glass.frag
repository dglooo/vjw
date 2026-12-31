// МЕРКАБА · cast glass. Every wedge is convex: the ray is followed to its real walls, twice round, once for each colour.
in vec3 vLocal, vStar, vWorld, vN, vT;
in vec2 vUv;
in vec4 vRim;
flat in int vPiece;
out vec4 frag;
float vein(vec3 p, vec3 n, float shift) {
    vec3 a = abs(n);
    vec2 q = a.y > a.x && a.y > a.z ? p.xz : a.x > a.z ? p.zy : p.xy;
    return texture(uVein,q*.23+vec2(.013*uTime+shift,.007*uTime)).x;
}
void main() {
    float s = seam(vStar), above = vPiece%2 == 0 ? 1. : -1.;
    if (s*above < 0. || (vWorld.y-uWater)*uSide < 0. && uSide < 0.) discard;
    s = abs(s);
    if (gl_FrontFacing == (uSide > 0.)) { // the glass is the frame turned through its middle: inside out
        frag = vec4(mix(COBALT*1.2,vec3(.8,.93,1.),exp(-s*7.))*(.15+2.4*exp(-s*5.))*uHot,1.);
        return;
    }
    mat3 body = uTurn[vPiece]*uBody[1], back = transpose(body);
    vec3 V = normalize(uEye-vWorld), N = normalize(vN), d = -(back*V), n = back*N;
    float nv = max(dot(N,V),0.), fres = .04+.96*pow(1.-nv,5.);
    int beam = int(vRim.z+.5);
    vec3 cut = transpose(uBody[1])*uCut, c = vec3(0.);
    for (int k=0; k<3; k++) {
        vec3 tint = vec3(k == 0,k == 1,k == 2), p = vLocal, r = refract(d,n,1./(1.42+.035*float(k)));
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
            sum += left*dot(tint,mix(COBALT,ICE,.3)*1.5*exp(-fold*46.)+COBALT*.5*exp(-fold*9.));
            float w = vein(q,m,.006*float(k))*(.4+.9*glow);
            sum += left*dot(tint,mix(COBALT*1.6,vec3(1.),smoothstep(.3,1.1,w)))*w*.95;
            sum += left*uHot*dot(tint,COBALT*1.3*glow+ICE*.5*exp(-abs(dot(q,cut))*9.));
            vec3 o = refract(r,-m,1.42+.035*float(k));
            if (dot(o,o) < .01) { p = q; r = reflect(r,m); left *= .8; continue; }
            vec3 w3 = body*o, at = uTurn[vPiece]*(uBody[1]*q)+uShift[vPiece], h;
            float hit = rocks(at,w3,h);
            sum += left*dot(tint,hit < 90. ? vec3(.02,.028,.045)+vec3(.09,.1,.12)*max(dot(h,uKey),0.)+COBALT*.12*pow(1.-abs(dot(h,w3)),2.) : studio(w3));
            break;
        }
        c += tint*sum*(1.-fres);
    }
    c += studio(reflect(-V,N))*(fres*1.1+.03);
    // Its own edges: ground flat, so they hold a line of light.
    float a = min(vRim.x,vRim.y), px = fwidth(a)+1e-4;
    c += mix(COBALT,ICE,.5)*2.1*smoothstep(.012+px,.0,a)*(.55+.45*step(vRim.x,vRim.y));
    c += COBALT*.7*exp(-a*17.);
    c += uHot*(COBALT*1.8*exp(-s*3.)+vec3(.85,.95,1.)*3.*smoothstep(.03,.0,s));
    frag = vec4(c,1.);
}
