precision highp float;
in vec2 vCell;
in vec3 vSeed;
in float vDepth, vThick, vYoung, vLit;
out vec4 frag;
void main() {
    float r = dot(vCell,vCell);
    if (r > 1.) discard;
    vec4 a = noiseAt(vCell*.9+vSeed.xy*91.+.12*uAge), b = noiseAt(vCell*2.3+vSeed.yx*47.+1.3*a.rg-.2*uAge), c = noiseAt(vCell*6.1+2.6*b.gb);
    float body = .5*a.r+.33*b.g+.17*c.b, d = vThick*smoothstep(.2,1.,body*(1.3-.7*r)+.1*(1.-r))*(1.-r)*(1.-r)*1.5;
    d = min(d,1.);
    if (d < .004) discard;
    // Thin smoke takes the light from behind, thick smoke keeps it.
    float T = through(vDepth), light = uGlow*vLit*(.1+.75*smoothstep(.4,.8,b.r))*(1.-.6*d);
    frag = vec4(light*d*T,uHeat*.09*vYoung*d*T*step(.5,a.g),d/max(vDepth,.03),d*.9);
}
