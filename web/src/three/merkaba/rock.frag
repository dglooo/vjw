// МЕРКАБА · split black basalt under one cold key with its true shadow, cobalt from behind, and the open seam.
in vec3 vLocal, vStar, vWorld, vN, vT;
in vec2 vUv;
in vec4 vRim;
flat in int vPiece;
out vec4 frag;
void main() {
    float s = seam(vStar), above = vPiece%2 == 0 ? 1. : -1.;
    if (s*above < 0. || vWorld.y < uWater && uSide < 0.) discard;
    s = abs(s);
    vec3 V = normalize(uEye-vWorld);
    if (gl_FrontFacing != (uSide > 0.)) { // looking into the broken wedge
        frag = vec4(mix(COBALT*.9*exp(-s*2.5),vec3(.8,.93,1.)*2.6,exp(-s*24.))*uHot,1.);
        return;
    }
    vec4 skin = texture(uSkin,vUv*.42);
    vec3 T = normalize(vT), N = normalize(vN), B = cross(N,T), flake = normalize(cross(dFdx(vWorld),dFdy(vWorld)))*uSide;
    float edge = min(vRim.x,vRim.y), bevel = smoothstep(.022,.0,vRim.x+.012*(skin.x-.5));
    N = normalize(mix(N,flake,.6)+(T*skin.y+B*skin.z)*.042);
    if (dot(N,V) < 0.) N = normalize(N-1.02*dot(N,V)*V);
    vec3 R = normalize(mix(normalize(vN),N,.4)); // the lamps behind see the block, not every grain
    vec3 m, from = vWorld+normalize(vN)*.05;
    float lit = rocks(from,uKey,m) < 100. ? 0. : 1., nl = max(dot(N,uKey),0.), nv = max(dot(N,V),0.);
    float dirt = mix(.05,1.,skin.w), wall = vRim.w > .5 ? .5 : 1.;
    vec3 H = normalize(uKey+V);
    float grain = .55+.9*skin.x, gloss = pow(max(dot(N,H),0.),26.);
    vec3 c = vec3(.86,.94,1.)*lit*dirt*(nl*nl*.2*grain*grain+gloss*.75*grain);
    // The sky side of the room: enough to read the stone in its own shadow.
    c += vec3(.5,.72,1.)*.015*dirt*wall*grain*(.6+.6*N.y+.3*N.z);
    // Two cobalt lamps behind, and the glass bodies between the wedges.
    vec3 L = normalize(vec3(.8,.3,-.62)), M = normalize(vec3(-.85,.16,-.5));
    c += COBALT*dirt*(.35+.9*skin.x)*(max(dot(R,L),0.)*.8+max(dot(R,M),0.)*.9+1.5*pow(1.-max(dot(R,V),0.),5.)*wall);
    if (vRim.w > .5) c += COBALT*dirt*(.5+.5*skin.x)*(.75*smoothstep(.75,.0,length(vStar.xy)*.42)+.18);
    c += COBALT*.13*max(-R.y,0.)*dirt;
    c += (COBALT*.7+ICE*.35)*bevel*(.35+.65*lit)*(.3+.9*skin.x);
    // The seam lights the stone next to it.
    vec3 toSeam = -uTurn[vPiece]*uCut*above;
    c += uHot*(COBALT*1.7*exp(-s*3.4)+ICE*.5*exp(-s*15.))*(.2+.8*max(dot(N,toSeam),0.))*dirt;
    c += uHot*(COBALT*1.4+ICE*.5)*smoothstep(.03,.0,s);
    frag = vec4(c,1.);
}
