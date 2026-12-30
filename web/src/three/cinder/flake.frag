precision highp float;
uniform vec3 cameraPosition;
uniform float uAlive, uPale, uClosed;
uniform vec3 uFocus;
in vec3 vP, vN;
in vec2 vCell;
in vec4 vSeed;
in float vDepth, vHold, vShade, vFire, vWhole;
out vec4 frag;
void main() {
    vec2 q = vCell;
    float y = q.y+.5;
    vec4 big = noiseAt(q*2.7+vSeed.xy*71.), mid = noiseAt(q*7.9+vSeed.yx*53.+.8*big.rg), fine = noiseAt(q*27.+vSeed.zx*37.+mid.gb), grit = noiseAt(q*83.+vSeed.yz*61.);
    // A torn sheet: a broad root, a crooked tip, bays that the fire has eaten.
    float x = q.x+(.5*(vSeed.x-.5)+.3*(big.r-.5))*y*y+.03*sin(y*9.+vSeed.x*30.)*y, w = .62*smoothstep(-.1,.16,y)*pow(max(0.,1.-y),.62+.75*vSeed.w);
    float m = w-abs(x)*(1.+.2*big.g)+(mix(.17,.1,vWhole)*(mid.g-.5)+mix(.08,.05,vWhole)*(fine.b-.5)+.03*(grit.r-.5))*(.35+y);
    m = min(m,abs(big.b-.24)*2.1+.2*mid.r+.04*(fine.g-.5)-.03+.4*vHold*(1.-y)+.12*vWhole);
    float a = clamp(m/max(fwidth(m),.012)+.5,0.,1.);
    if (a < .1) discard;
    vec3 v = unit(cameraPosition-vP), n = unit(vN);
    bool under = dot(n,v) < 0.;
    if (under) n = -n;
    float soft = smoothstep(.09,.02,fwidth(m));
    n = unit(n+soft*(.3*(mid.rgb-.5)+.22*(fine.rgb-.5)+.14*(grit.rgb-.5)));
    // One dark grey for all of them: it is the light from above that makes the difference. Veins, soot, a thin pale edge.
    float sky = max(0.,.3+.7*dot(n,uLamp)), vein = smoothstep(.06,.0,abs(mid.r-.5+.3*(fine.b-.5)))*soft;
    float paper = (.12+.075*vSeed.y)*(.6+.7*big.g)*(1.-.35*vein)*(.82+.36*grit.g*soft)*(.7+.6*mid.b);
    float rim = smoothstep(.035,.0,m)*soft, root = mix(1.,smoothstep(-.1,.42,y+.25*(big.a-.5)),.72*vHold);
    float light = uGlow*(paper*(.15+.78*sky*sky)+uPale*rim*(.015+.07*sky))*root*mix(1.18*vShade,.2+1.1*vShade*vShade,.75*vHold)*(under ? .4 : 1.);
    // The fire lies under the roots. Its light creeps out along the edges of the sheets above it.
    float crumbs = .08+2.6*smoothstep(.46,.78,.55*fine.r+.45*grit.b), deep = pow(max(0.,1.-1.9*y+.6*(mid.g-.5)),2.2);
    // Close to the lens the glowing rim of a sheet would be a loop of light: there it is out.
    float alive = smoothstep(.75,.97,vDepth/uFocus.x)*step(vSeed.w,uAlive)*smoothstep(.52,.66,noiseAt(q*2.1+vSeed.xy*19.+.1*uCrawl).g)*(1.-uClosed), way = .02+.1*fract(vSeed.x*7.+.03*uCrawl)+.05*(fine.r-.5), line = smoothstep(.028,.0,abs(m-way))*soft;
    float ember = (1.-uClosed)*vFire*crumbs*(2.*deep+.8*smoothstep(.05,.0,m)*(.2+deep))+uHeat*alive*(1.-.85*vHold)*(1.5*line*crumbs+.03*smoothstep(.07,.0,m-way));
    float T = through(vDepth);
    frag = vec4(light*(1.-.7*alive*line)*T,(ember+.07*light)*T,1./max(vDepth,.03),a);
}
