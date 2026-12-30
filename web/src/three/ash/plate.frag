precision highp float;
uniform vec3 cameraPosition;
in vec3 vP, vN;
in vec2 vCell, vBark;
in vec3 vSeed;
in float vDepth, vWall, vAir, vHot;
out vec4 frag;
void main() {
    vec3 v = cameraPosition-vP, n = unit(vN);
    float D = length(v), air = smoothstep(.02,.3,vAir);
    v /= D;
    bool under = dot(n,v) < 0.;
    if (under) n = -n;
    vec2 q = vBark, chip = noiseAt(vCell*3.1+vSeed.yx*33.).rg;
    float edge = max(abs(vCell.x),abs(vCell.y))*2.+.34*(chip.r-.5), bite = noiseAt(vCell*1.4+vSeed.xy*51.).b;
    if (edge > 1.22-.3*bite-air*(.15+.45*bite)) discard; // it breaks at the corners when it leaves
    float w = max(length(dFdx(q)),length(dFdy(q))), close = smoothstep(.0026,.0006,w), mid = smoothstep(.02,.004,w);
    vec4 big = noiseAt(q*vec2(17.,8.)), fibre = noiseAt(vec2(q.x*230.+2.*big.r,q.y*21.)), dust = noiseAt(q*vec2(540.,490.));
    float patch_ = mix(.55,noiseAt(q*vec2(71.,43.)+.8*fibre.rg).b,mid);
    // Fibres along the trunk. Where the wood shrank they are checked across.
    float at = q.y*47.+2.1*noiseAt(vec2(q.x*37.,q.y*9.)+vSeed.xy*30.).g+.9*noiseAt(q*vec2(170.,60.)).r+vSeed.x*40., check = 1.-smoothstep(.0,.13,1.-abs(fract(at)-.5)*2.);
    check *= smoothstep(.34,.52,noiseAt(vec2(q.x*13.+floor(at)*7.7,vSeed.x*31.)).b);
    vec4 face = checked(q);
    float h = close*(.0015*face.w-.0036*check+.0016*fibre.r+.0007*dust.r)+mid*(.007*big.b+.004*noiseAt(q*vec2(47.,19.)).g);
    // Relief from the slope of the height on the screen.
    vec3 px = dFdx(vP), py = dFdy(vP), r1 = cross(py,n), r2 = cross(n,px);
    float det = dot(px,r1);
    n = unit(abs(det)*n-(det < 0. ? -1. : 1.)*(dFdx(h)*r1+dFdy(h)*r2)*1.5+close*.32*(face.xyz-.5));
    float wall = clamp(vWall*1.3-.15,0.,1.), gloss = (.2+1.5*vSeed.y*vSeed.y*vSeed.y)*(.12+1.7*big.g*big.g)*(.55+.7*fibre.g)*(.25+1.7*patch_*patch_)*(1.-.85*close*check)*mix(1.,(.4+1.7*face.z*face.z)*(.12+.88*face.w)*(.25+1.6*fibre.g*fibre.g+.5*dust.g),close)*(under ? .3 : 1.);
    float silver = graphite(n,v,gloss);
    // White ash stays where the fire went last: on the rims.
    float pale = smoothstep(.7,1.02,edge)*big.b*(1.-.8*wall)+.12*close*check*step(.6,big.r);
    silver += uGlow*uSheen*pale*(.02+.13*max(0.,.2+dot(n,uKey)))*(.5+dust.g);
    // The embers in the cracks shine on the walls. Torn off, a plate smoulders along its rim.
    float hot = max(bed(vBark,vSeed.z),vHot*uHeat)*(.35+1.1*chip.g*chip.g);
    float front = .72+.3*chip.g+.1*sin(uCrawl*(.6+vSeed.x)+vSeed.y*40.), line = smoothstep(.05,.0,abs(edge-front+air*.4*bite))*smoothstep(.52,.7,noiseAt(vCell*4.7+vSeed.xy*77.+.13*uCrawl).r);
    float ember = hot*(wall*wall+.1*smoothstep(.8,1.05,edge))*exp(-7.*vAir)+uHeat*smoothstep(.0,.05,vAir)*exp(-.55*vAir)*step(vSeed.y,.42)*(.25+1.5*fibre.b*fibre.r)*line;
    float T = through(vDepth);
    frag = vec4(silver*T,ember*T,1./max(vDepth,.03),1.);
}
