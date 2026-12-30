precision highp float;
uniform vec3 cameraPosition;
uniform vec2 uGain;
uniform float uInside, uSide;
in vec3 vP, vN;
in float vDepth, vAge;
out vec4 frag;
void main() {
    vec3 v = EYE-vP;
    float D = length(v), inv = 1./max(vDepth,.03);
    v /= D;
    vec3 n = unit(vN);
    #if defined(RIM)
    // Wet skin catches the light in broken pieces.
    vec4 w = noiseAt(vP.xy*9.+vP.z*7.), fine = noiseAt(vP.zy*41.+vP.x*23.);
    vec2 c = min(vec2(2.2),5.*lit(vP,n,.1))*smoothstep(.34,.8,w.r*.7+fine.g*.45)+.06*air(EYE,-v,D);
    frag = vec4(c,(c.x+c.y)*inv,inv);
    #elif defined(GHOST)
    float f = max(0.,1.-abs(dot(n,v))), edge = pow(f,2.6);
    vec4 torn = noiseAt(vec2(vP.y*13.+vP.x*9.,vP.z*11.+vAge*17.)), fine = noiseAt(vP.xy*46.+vAge*31.);
    float hold = smoothstep(.2+.5*vAge,.62+.5*vAge,torn.r+.35*fine.g), x = (.6*edge+.2*(1.-f)*(1.-f)+.04)*hold*(.35+.9*fine.r)*(1.-.4*vAge);
    vec2 c = (uSide < 0. ? vec2(uGain.x,0.) : vec2(0.,uGain.y))*x;
    frag = vec4(c,(c.x+c.y)*inv,.35*hold*min(1.,uGain.x+uGain.y));
    #else
    // A hole in the picture. At the swap it is turned inside out: light breaks through the skin in shreds.
    vec4 w = noiseAt(vec2(vP.y*9.+vP.z*5.,vP.x*7.+vP.z*4.)+uDrift*3.), fine = noiseAt(vP.zy*vec2(23.,37.)+w.rg*3.);
    float f = max(0.,1.-abs(dot(n,v))), torn = smoothstep(.42,.72,w.r*.75+fine.g*.35);
    vec2 c = .1*air(EYE,-v,D)+uInside*smoothstep(.35,.9,vP.y)*vec2(0.,torn*(.4+1.5*f*f)+.35*smoothstep(.7,.95,fine.b));
    frag = vec4(c,(c.x+c.y)*inv,inv);
    #endif
}
