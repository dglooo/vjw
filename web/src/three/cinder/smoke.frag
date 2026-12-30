precision highp float;
uniform sampler2D uWood;
uniform vec4 uStand;
uniform vec3 uFocus;
uniform vec2 uRes;
in vec2 vCell;
in vec4 vSeed;
in float vDepth, vThick;
out vec4 frag;
void main() {
    float r = dot(vCell,vCell);
    if (r > 1.) discard;
    vec4 a = noiseAt(vCell*.8+vSeed.xy*91.+.1*uAge), b = noiseAt(vCell*2.1+vSeed.yx*47.+1.5*a.rg-.16*uAge), c = noiseAt(vCell*5.7+2.4*b.gb+.1*uAge), e = noiseAt(vCell*13.+2.*c.rb);
    float body = .5*a.r+.32*b.g+.13*c.b+.05*e.g, d = min(1.,vThick*smoothstep(.34,.86,body*(1.35-.7*r))*(1.-r)*(1.-r)*2.2);
    // It lies over the finished wood, and nothing solid cuts it.
    float behind = 1./max(texture(uWood,gl_FragCoord.xy/uRes).b,.0025)-vDepth;
    d *= smoothstep(-.05,.3,behind/uStand.z);
    if (d < .004) discard;
    // It is lit from above, so every coil has a bright back and a dark belly.
    float relief = b.g-noiseAt((vCell-vec2(0.,.16))*2.1+vSeed.yx*47.+1.5*a.rg-.16*uAge).g+.35*(c.b-.5), T = through(vDepth);
    float light = uGlow*clamp(.1+.5*relief+.09*vCell.y,.015,.34);
    frag = vec4(light*T,0.,clamp(-uFocus.y*(1.-uFocus.x/vDepth),-uFocus.z,uFocus.z),1.)*d;
}
