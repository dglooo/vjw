precision highp float;
uniform vec3 cameraPosition;
uniform float uWhole, uOver, uBare, uClosed;
in vec3 vP;
in vec2 vUv;
in float vDepth;
out vec4 frag;
void main() {
    if (vP.y < 0.) discard;
    vec2 q = own(vP).xy;
    vec4 big = noiseAt(q*9.), mid = noiseAt(q*31.+big.rg), fine = noiseAt(q*117.+mid.gb);
    float wall = smoothstep(.1,.35,slope(vUv).z); // the side of a relief is nothing to look at
    vec2 uv = vUv+wall*(vec2(.007,.012)*(mid.gb-.5)+vec2(.004,.007)*(fine.rb-.5)); // charcoal has no smooth outline
    vec4 m = textureLod(uRelief,uv,0.);
    float ragged = .5*big.b+.35*mid.g+.15*fine.r, wild = torn(vP), low = max(smoothstep(.93,1.,vUv.y+.1*(big.r-.5)),1.1*smoothstep(.11,.02,min(vUv.x,1.-vUv.x)+.16*(big.r-.5)+.05*(mid.r-.5))); // the picture of the camera ends there
    // Where the wind has the body, only lace is left of it.
    float gone = max(max(wild*.92,low),max(uOver,1.-uWhole));
    if (m.b < .5 || ragged < gone*.98-.06) discard;
    // Checked like burnt wood, rough and dull: each block has a face of its own.
    vec4 block = checked(q*vec2(.62,.9)+.05*big.rg), grit = noiseAt(q*410.+fine.rg);
    vec3 n = unit(slope(uv)+1.1*(block.xyz-.5)+.7*(mid.rgb-.5)+.9*(fine.rgb-.5)+.8*(grit.rgb-.5));
    float sky = max(0.,.3+.7*dot(n,uLamp)), rough = (.2+1.2*fine.b*fine.b)*(.3+mid.b)*(.4+1.2*grit.r*grit.r);
    // It burns in the grooves between the blocks: crumbs, not lines, and not everywhere.
    float crumbs = smoothstep(.5,.78,.5*fine.g+.5*grit.g), crack = smoothstep(.36,.04,block.w)*(.03+2.4*crumbs*mid.b)*smoothstep(.45,.7,noiseAt(q*7.+vec2(0.,.05*uCrawl)).a+.35*(mid.b-.5));
    float hot = fire(vP), bare = max(uBare,.9*hurry(uv))*(.35+.65*m.g);
    float ember = (1.-.6*calm(vP))*wall*(1.-uClosed)*(crack*(1.1*hot+uHeat*bare)*(1.-.55*wild)+.05*hot*mid.b)+.55*(1.-uClosed)*uHeat*smoothstep(.04,.0,ragged-gone*.98+.06)*step(.02,gone)*smoothstep(.45,.75,big.g)*(.3+fine.b);
    float T = through(vDepth);
    frag = vec4(uGlow*.2*sky*sky*(.3+.7*block.w)*rough*m.g*(1.-.6*nook(uv,m.r))*wall*T,ember*T,1./max(vDepth,.03),1.);
}
