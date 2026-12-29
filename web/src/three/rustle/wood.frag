precision highp float;
uniform sampler2D uBoughs;
uniform vec3 cameraPosition;
in vec3 vP, vN;
in vec2 vUv;
in float vDepth, vHeight;
out vec4 frag;

void main() {
    vec3 v = normalize(cameraPosition-vP), n = normalize(vN);
    float T = exp(-uHaze*max(0.,vDepth-uClear)*(1.+.5*exp(-.5*max(vHeight,0.)))), a = 1., value;
    #ifdef TRUNK
        // Plates of bark, split along the grain. Only grazing light finds the wet ridges.
        vec4 plate = noiseAt(vUv*vec2(9.,1.4));
        vec4 crack = noiseAt(vUv*vec2(31.,5.)+2.2*plate.rg);
        vec4 grit = noiseAt(vUv*vec2(77.,29.)+1.7*crack.gb);
        float bark = .42*plate.b+.35*crack.r+.23*grit.g, wet = smoothstep(.45,.74,bark);
        vec3 rough = normalize(n+.75*(crack.rgb-.5)+.45*(grit.rgb-.5));
        float edge = max(0.,1.-abs(dot(n,v))), rim = pow(edge,2.6)*(.5+.5*dot(rough,uKey));
        value = uGlow*(rim*wet*.5+.028*wet*max(0.,.4+dot(rough,uKey)))+.004*bark;
    #else
        a = texture(uBoughs,vUv).r;
        a = min(1.,a*1.45);
        if (a<.12) discard;
        value = uGlow*.03*a*(.4+.6*max(0.,-dot(v,uKey)));
    #endif
    frag = vec4(value*T,T,1./max(vDepth,.05),a);
}
