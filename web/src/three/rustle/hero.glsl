// One dead beech leaf at arm's length. Half of its flesh has rotted away and left the lace of veins.
float width(float y) {
    float t = clamp((y+.34)/.8,0.,1.);
    return .262*pow(sin(3.14159*pow(t,.78)),.86)*(1.+.035*abs(sin(t*57.)))+.012*(noiseAt(vec2(y*17.,4.)).r-.5);
}
// Distance to the nearest wall between cells, in cells, and the cell's own number.
vec2 cells(vec2 p) {
    vec2 i = floor(p), f = p-i;
    float a = 9., b = 9., id = 0.;
    for (int y=-1; y<2; y++) for (int x=-1; x<2; x++) {
        vec4 h = noiseAt(i+vec2(x,y)+.5);
        vec2 d = vec2(x,y)+h.xy-f;
        float r = dot(d,d);
        if (r<a) { b = a; a = r; id = h.z; } else b = min(b,r);
    }
    return vec2(sqrt(b)-sqrt(a),id);
}
// x: what it lets through, y: cover, z: height of the vein relief.
vec3 lace(vec2 p) {
    float px = max(fwidth(p.x)+fwidth(p.y),.0006), side = p.x < 0. ? -1. : 1.;
    vec4 warp = noiseAt(p*9.+3.);
    float mid = p.x-.014*sin(p.y*7.+.6), x = abs(mid), w = width(p.y);
    float edge = w-x-.008*(noiseAt(p*43.).g-.5);
    // Whole bites from the margin.
    edge = min(edge,length(p-vec2(.235,.12))-.062-.012*warp.x);
    edge = min(edge,length(p-vec2(-.2,-.17))-.05-.012*warp.y);
    float inside = smoothstep(-px,px,edge);
    float rib = 1.-smoothstep(-px,px,x-.0072*(1.-.8*smoothstep(-.3,.46,p.y)));
    rib = max(rib,(1.-smoothstep(-px,px,abs(p.x-.03*(p.y+.34)*(p.y+.34)*6.)-.007))*step(-.49,p.y)*step(p.y,-.33));
    // Side veins leave the midrib and bow towards the tip.
    float v = (p.y-.62*x-1.15*x*x+.012*side+.012*(warp.z-.5))*15.;
    float line = abs(fract(v)-.5)/15.*.82, thick = .0034*(1.-.65*x/max(w,.02));
    float branch = 1.-smoothstep(-px,px,line-thick);
    float along = x*21.+3.*noiseAt(vec2(floor(v)*3.7+side,1.)).r, rung = abs(fract(along+.35*(warp.w-.5)+.4*fract(v))-.5)/21.;
    float ladder = (1.-smoothstep(-px,px,rung-.0011))*.75;
    vec2 net = cells(p*64.+warp.xy), lattice = cells(p*170.+2.*warp.zw);
    float mesh = (1.-smoothstep(.02,.02+64.*px*1.3+.06,net.x))*.7, fine = (1.-smoothstep(.03,.12+170.*px,lattice.x))*.38*smoothstep(.004,.0014,px);
    float veins = max(max(rib,branch),max(ladder,max(mesh,fine)));
    // Rot starts between the veins near the bites and spreads.
    float rot = noiseAt(p*4.3+8.).b*.55+noiseAt(p*11.+2.).a*.3+.15*net.y+.55*smoothstep(.2,.0,length((p-vec2(.13,.02))*vec2(1.,.75)))-.12*smoothstep(.0,.3,-p.y);
    float gone = smoothstep(.66,.7,rot)*(1.-smoothstep(.25,.6,max(rib,max(branch,max(ladder,mesh*1.3)))));
    float stain = smoothstep(.42,.66,rot), flesh = (.52+.2*net.y+.16*lattice.y)*(1.-.72*stain)+.12*(warp.x-.5);
    flesh *= 1.-.55*(1.-smoothstep(0.,.03,edge));
    float through = flesh*(1.-.86*max(rib,.92*branch))*(1.-.55*ladder)*(1.-.5*mesh)*(1.-.4*fine);
    float cover = max(inside*(1.-gone),(1.-smoothstep(-px,px,x-.007))*step(-.49,p.y)*step(p.y,-.3));
    return vec3(through,cover,veins);
}
