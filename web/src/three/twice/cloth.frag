precision highp float;
uniform vec3 cameraPosition;
uniform vec2 uGain;
uniform float uSide, uTear, uSpan, uBlack;
centroid in vec3 vP, vN, vW;
centroid in vec4 vCloth;
centroid in float vDepth, vShare;
out vec4 frag;
// Folds run along the pull and wander; a few deep ones, some small ones between.
float pleat(float x, float u, float s) {
    vec2 q = vec2(x*2.6+s*311.+1.6*noiseAt(vec2(u*2.2,s*83.)).r,u*1.5+s*17.);
    return noiseAt(q).r+.34*noiseAt(q*vec2(2.7,2.1)+5.).g+.1*noiseAt(q*vec2(7.3,3.)+9.).b;
}
void main() {
    float x = vCloth.x, u = vCloth.y, seed = vCloth.z, wide = vCloth.w, inv = 1./max(vDepth,.03);
    vec3 v = normalize(EYE-vP), n = unit(vN);
    #ifdef THREAD
    vec3 l = normalize((uSide < 0. ? uRed.xyz : uBlue.xyz)-vP);
    float tl = dot(n,l), tv = dot(n,v), shine = pow(clamp(sqrt(max(0.,(1.-tl*tl)*(1.-tv*tv)))-tl*tv,0.,1.),14.);
    float beads = noiseAt(vec2(seed*217.,u*70.)).r, light = (.16+1.5*shine+1.2*smoothstep(.78,.95,beads))*smoothstep(1.,.75,u)*(.3+.9*noiseAt(vec2(seed*91.,u*9.)).g);
    float q = 1.-x*x, a = vShare*mix(1.-x*x*.4,.8*q*q,wide); // a hair near the glass has no edge
    if (uBlack > .5 && a < .3) discard;
    if (uBlack > .5) { frag = vec4(vec2(0.),0.,inv); return; }
    #else
    // The weave parts and leaves holes where the cloth is old.
    float X = (x+1.)*wide*46.;
    vec4 warp = noiseAt(vec2(X*4.3+seed*311.,u*5.+seed*17.)), fine = noiseAt(vec2(X*9.3+seed*97.,u*17.)), rip = noiseAt(vec2(X*.42+seed*71.,u*6.6+seed*29.));
    float edge = 1.-abs(x)-.5*rip.b*(.25+u)-.16*fine.g*(.3+u), tatter = rip.r*.72+warp.g*.28;
    float hold = smoothstep(0.,.05,edge)*smoothstep(0.,.07,tatter-mix(.05,.58,pow(u,.7))*uTear)*smoothstep(1.,.75,u+.3*warp.b);
    if (hold < .02) discard;
    float a = hold*vShare;
    if (uBlack > .5) { // a wet rag ends in a point
        if (hold < .3 || abs(x) > pow(1.-u,.6)*(.45+.75*rip.g)) discard;
        frag = vec4(0.,0.,0.,inv);
        return;
    }
    // Wet gauze between us and its light: dark where it lies flat, bright along every fold and hem.
    float lean = (pleat(x+.035,u,seed)-pleat(x-.035,u,seed))/.07;
    n = unit(n+vW*lean*1.5);
    float f = abs(dot(n,v)), fold = smoothstep(.62,.0,f);
    vec3 h = unit(v+normalize((uSide < 0. ? uRed.xyz : uBlue.xyz)-vP));
    float wet = pow(abs(dot(n,h)),48.)*smoothstep(.3,.9,fine.r);
    float hem = smoothstep(.1,.02,edge)*hold;
    float light = (.03+1.15*fold*fold*fold+.16*fold)*(.72+.42*warp.r)*(1.-.35*u)+.8*wet+.22*hem;
    #endif
    vec2 c = (uSide < 0. ? vec2(uGain.x,0.) : vec2(0.,uGain.y))*light*a;
    #ifdef THREAD
    float thick = .8;
    #else
    float thick = uSide < 0. ? .5+.35*fold : .3;
    #endif
    thick *= a*min(1.,uGain.x+uGain.y);
    frag = vec4(c,(c.x+c.y)*inv,thick);
}
