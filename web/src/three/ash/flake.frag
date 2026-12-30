precision highp float;
uniform vec3 cameraPosition;
uniform float uAlive; // how many of them still smoulder
in vec3 vP, vN;
in vec2 vCell;
in vec3 vSeed;
in float vDepth, vAir;
out vec4 frag;
void main() {
    vec2 q = vCell;
    vec4 big = noiseAt(q*3.1+vSeed.xy*71.), mid = noiseAt(q*8.7+vSeed.yx*53.+big.rg), fine = noiseAt(q*31.+vSeed.zx*37.+mid.gb);
    // m > 0 inside. The fire has eaten bays and holes into the sheet.
    float m = 1.-2.05*length(q)+.75*(big.r-.52)+.4*(mid.g-.5)+.13*(fine.b-.5);
    m = min(m,abs(big.b-.3)*2.2+.28*mid.r-.02);
    float a = clamp(m/max(fwidth(m),.02)+.5,0.,1.);
    if (a < .08) discard;
    vec3 v = unit(cameraPosition-vP), n = unit(vN);
    if (dot(n,v) < 0.) n = -n;
    n = unit(n+.35*(mid.rgb-.5)+.2*(fine.rgb-.5));
    float back = .5-.5*dot(n,uKey), rim = smoothstep(.2,.0,m)*smoothstep(.3,.06,fwidth(m)), fibre = .55+.45*fine.r;
    // Paper that is all ash: the light comes through it, most of all at the thin edge.
    float silver = uGlow*(.02+.19*rim*(.3+back)+.1*back*back*mid.b*fibre)*(.6+.7*fine.g)+.3*graphite(n,v,(.3+1.1*mid.r)*fine.b);
    // One line of fire crawls inwards and dies.
    float at = .05+.16*fract(vSeed.x*7.+.035*uCrawl)+.05*(fine.r-.5), alive = step(vSeed.z,uAlive)*smoothstep(.45,.62,noiseAt(q*2.3+vSeed.xy*19.+.11*uCrawl).g);
    float line = smoothstep(.055,.0,abs(m-at));
    float ember = uHeat*alive*(1.5*line*line+.1*smoothstep(.2,.0,m-at))*(.35+.65*exp(-.5*vAir));
    float T = through(vDepth);
    frag = vec4(silver*(1.-.6*alive*line)*T,ember*T,1./max(vDepth,.03),a);
}
