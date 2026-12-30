precision highp float;
uniform vec3 cameraPosition, uLamp;
uniform float uLampGain, uNarrow;
in vec3 vP, vN;
in vec2 vUv;
in float vDepth;
out vec4 frag;

void main() {
    float lay = vUv.x*3.+vUv.y*760.; // three strands
    vec3 v = normalize(cameraPosition-vP), n = normalize(normalize(vN)+vec3(.35*cos(lay),.5*cos(lay),.0)+.5*(noiseAt(vP.xy*90.).rgb-.5));
    vec3 l = normalize(uLamp);
    float edge = 1.-abs(dot(n,v)), groove = .35+.65*abs(sin(lay*.5));
    float value = uGlow*groove*(.4+1.1*noiseAt(vP.xy*3.).b)*(uLampGain*(1.-uNarrow)*(.03*max(0.,.25+dot(n,l))+.08*pow(max(0.,dot(n,normalize(v+l))),10.))+.3*pow(edge,2.5)*(.5+.5*dot(n,uKey)));
    float far = exp(-uHaze*max(0.,vDepth-uClear));
    frag = vec4(value*far,far,1./max(vDepth,.05),1.);
}
