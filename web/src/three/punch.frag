precision highp float;
uniform sampler2D uNoise, uSlots;
in vec3 vPosition, vNormal;
in vec2 vGrid;
flat in float vKind;
out vec4 colour;

void main() {
    vec3 eye = normalize(-vPosition);
    vec3 n = normalize(vNormal);
    float depth = -vPosition.z;
    vec3 gold = vec3(1.66,.693,.147);
#ifdef BLANK
    float light = .5+.5*dot(n,normalize(vec3(-.47,.84,-.26)));
    vec2 dist = min(vGrid,1.-vGrid)/max(fwidth(vGrid),vec2(.0001));
    float lip = exp2(-1.11*min(dist.x,dist.y));
    float grain = texture(uNoise,vGrid*vec2(.18,.036)).g;
    vec3 metal = vec3(.225,.164,.122)*(.19+.81*light*light+.23*grain);
    vec3 edge = vec3(1.76,.852,.204)*(.154+1.31*light*light+.086*grain);
    vec3 c = mix(edge,metal,vKind) + lip*gold*(.13+.81*light);
    colour = vec4(c,clamp(3.85*(2.09-depth),0.,5.8));
#else
    ivec2 cell = ivec2(floor(vGrid));
    int row = clamp(cell.y,0,8);
    vec4 rnd = texelFetch(uNoise,ivec2(cell.x&255,row+23),0);
    vec4 bank = texelFetch(uNoise,ivec2((cell.x&255)/4,row+44),0);
    float cut = texelFetch(uSlots,ivec2(cell.x&255,row),0).r;
    float punched = step(.01,cut);
    // Shallow, uneven registration cuts are already in the stock. The live dies open it through.
    float guide = step(.33,bank.x)*step(.28,rnd.x);
    float hole = max(punched,guide);
    float size = mix(.19+.57*bank.z,cut,punched);
    vec2 halfSlot = vec2(.233+.155*size,.094+.351*size);
    if (vKind > 2.5) halfSlot.x *= .63;
    vec2 footprint = max(fwidth(vGrid),vec2(.0001));
    vec2 d = (abs(fract(vGrid)-.5)-halfSlot)/footprint;
    float distancePx = max(d.x,d.y);
    float opening = (1.-smoothstep(-.56,.56,distancePx))*hole;
    float light = max(punched,smoothstep(.38,.67,bank.y+.22*rnd.y));
    float glow = exp2(-.46*max(distancePx,0.))*hole*light;
    if (vKind > 2.5) {
        float beam = step(.62,rnd.z)*light*(opening+.14*glow);
        colour = vec4(gold*beam*(.36+.64*bank.w),3.);
        return;
    }

    vec2 p = vGrid*vec2(.073,.116);
    vec3 grain = texture(uNoise,p).rgb;
    vec3 pit = texture(uNoise,p*.055).rgb;
    float drag = texture(uNoise,(p+vec2(.31,-.23)*p.yx)*vec2(1.18,.062)).g;
    float scrape = texture(uNoise,(p.yx+vec2(.55,-.41)*p)*vec2(1.31,.037)).b;
    float scratch = smoothstep(.735,.95,max(drag,scrape))*(.23+.77*pit.g);
    float rough = .63+.36*grain.r+.26*pit.b+.28*(drag-.5)+.51*scratch;
    if (dot(n,eye)<0.) n = -n;
    float facing = max(0.,dot(n,eye));
    float key = pow(max(0.,dot(n,normalize(vec3(-.61,.21,.77)))),17.);
    float fill = pow(max(0.,dot(n,normalize(vec3(.56,-.16,.84)))),11.);
    float crown = smoothstep(-.15,.49,vPosition.y);
    float sheen = .069+.073*facing+.307*key+.271*fill*crown+.12*scratch;
    sheen *= .47+.53*smoothstep(.06,.59,facing);
    vec3 steel = rough*sheen*vec3(1.05,.90,.81);
    steel += .058*grain.b*scratch;
    float edgePx = min(vGrid.y,9.-vGrid.y)/footprint.y;
    float rim = 1.-smoothstep(.07,2.15+.91*pit.r,edgePx);
    steel += rim*(.45+.76*grain.g+.81*key)*vec3(1.,.868,.71);

    float hot = exp2(-.62*(vGrid.y-4.5)*(vGrid.y-4.5)-.89*vPosition.x*vPosition.x);
    // The same apertures, bilinear here to let the fixed lamp graze neighbouring bevels.
    float spill = texture(uSlots,vGrid/vec2(256.,9.)).r*hot;
    float lip = exp2(-1.9*abs(distancePx-.55))*hole;
    float leak = smoothstep(-.18,.16,facing+.23*rnd.a-.26);
    vec3 lamp = gold*(.74+.26*bank.a+.36*hot) + hot*vec3(.21,.49,.208);
    vec3 inner = mix(vec3(.035,.021,.013),lamp,light*leak);
    steel += lip*vec3(.34,.224,.144)*(.32+grain.b) + gold*(.33+lip)*spill;
    vec3 c = mix(steel,inner,opening);
    c += vec3(.62,.238,.045)*glow*(.24+1.36*hot)*(1.-opening);
    float farTape = smoothstep(5.3,13.1,depth);
    c *= 1.-.53*farTape;
    colour = vec4(c,3.84*farTape);
#endif
}
