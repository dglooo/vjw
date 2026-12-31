// МЕРКАБА · split black basalt under one cold key with its true shadow, cobalt from behind, and the open seam.
in vec3 vLocal, vStar, vWorld, vN, vT;
in vec2 vUv;
in vec4 vRim;
flat in int vPiece;
out vec4 frag;
void main() {
    float s = seam(vStar), above = vPiece%2 == 0 ? 1. : -1.;
    if (s*above < 0. || vWorld.y < uWater && uSide < 0.) discard;
    s = abs(s)*max(1.,3.6/length(uEye-vWorld)); // a line of light stays a line when the lens is close
    vec3 V = normalize(uEye-vWorld);
    float inner = gl_FrontFacing != (uSide > 0.) ? 1. : 0.; // looking into the broken wedge
    vec4 skin = texture(uSkin,vUv*.42);
    vec3 T = normalize(vT), N = normalize(vN)*(1.-2.*inner), B = cross(N,T), flake = cross(dFdx(vWorld),dFdy(vWorld));
    flake = dot(flake,flake) > 1e-18 ? normalize(flake)*uSide : N;
    float edge = min(vRim.x,vRim.y), bevel = smoothstep(.022,.0,vRim.x+.012*(skin.x-.5));
    N = normalize(mix(N,flake,.6)+(T*skin.y+B*skin.z)*.042);
    if (dot(N,V) < 0.) N = normalize(N-1.02*dot(N,V)*V);
    vec3 R = normalize(mix(normalize(vN),N,.4)); // the lamps behind see the block, not every grain
    vec3 m, from = vWorld+normalize(vN)*.05;
    float lit = rocks(from,uKey,m) < 100. ? 0. : 1., nl = max(dot(N,uKey),0.), nv = max(dot(N,V),0.);
    float dirt = mix(.02,1.,skin.w), wall = vRim.w > .5 ? .5 : 1.;
    vec3 H = normalize(uKey+V);
    float grain = .55+.9*skin.x, shine = max(dot(N,H),0.), gloss = .13*pow(shine,16.)+.75*grain*pow(shine,90.);
    vec3 c = vec3(.86,.94,1.)*lit*dirt*(.38*nl*nl/(1.+1.7*nl*nl)*grain*grain+gloss*grain);
    // The sky side of the room: enough to read the stone in its own shadow.
    c += vec3(.5,.72,1.)*.015*dirt*wall*grain*(.6+.6*N.y+.3*N.z);
    // Even in blue light every facet has its own tone.
    float tone = min(1.,.2+.8*length(uEye-vWorld)/3.2)*grain*grain*(.25+1.1*pow(.5+.5*dot(N,normalize(vec3(-.35,.75,.55))),2.));
    // Two cobalt lamps behind, and the glass bodies between the wedges.
    vec3 L = normalize(vec3(.8,.3,-.62)), M = normalize(vec3(-.85,.16,-.5));
    c += COBALT*dirt*tone*(pow(max(dot(R,L),0.),1.6)*.34+pow(max(dot(R,M),0.),1.6)*.38+1.5*pow(1.-max(dot(R,V),0.),5.)*wall);
    if (vRim.w > .5) c += COBALT*dirt*tone*(.5*smoothstep(.75,.0,length(vStar.xy)*.42)+.1)/(1.+2.4*uPart);
    c += COBALT*.2*max(-R.y,0.)*dirt*tone;
    c += (COBALT*.7+ICE*.35)*bevel*(.35+.65*lit)*(.3+.9*skin.x);
    // The seam lights the stone next to it.
    vec3 toSeam = -uTurn[vPiece]*uCut*above;
    c += uHot/(1.+2.2*uPart)*(COBALT*1.7*exp(-s*3.4)+ICE*.5*exp(-s*15.))*(.2+.8*max(dot(N,toSeam),0.))*dirt;
    c += uHot*(COBALT*1.4+ICE*.5)*smoothstep(.03,.0,s)/(1.+.5*uPart);
    c = mix(c,c*.5+uHot*(COBALT*.4*exp(-s*3.)*tone*dirt+vec3(.8,.93,1.)*2.4/(1.+.9*uPart)*exp(-s*(26.+26.*uPart))),inner);
    frag = vec4(sane(c),1.);
}
