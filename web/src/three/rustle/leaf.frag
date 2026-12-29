precision highp float;
uniform sampler2D uLeaves;
uniform vec3 cameraPosition;
uniform float uLine;
in vec2 vUv;
in vec3 vN, vP;
in float vLight, vLine, vDepth, vWet;
out vec4 frag;

void main() {
    #ifdef SHADE
        frag = vec4(vN,vLight)*vLine;
    #else
    vec4 leaf = texture(uLeaves,vUv);
    float a = clamp((leaf.r-.5)/max(fwidth(leaf.r),.06)+.5,0.,1.);
    if (a<.06) discard;
    vec3 n = normalize(vN), v = normalize(cameraPosition-vP);
    if (dot(n,v)<0.) n = -n;
    // Stained glass: the far side gathers the fog, the tissue filters it, the veins stay dark.
    float back = .5-.5*dot(n,uKey), front = 1.-back;
    float tissue = leaf.g*leaf.g;
    float glow = uGlow*vLight*(.12+1.25*back*back)*tissue*1.5;
    float film = pow(max(0.,dot(reflect(-v,n),uKey)),14.)*(.25+.75*vWet);
    float graze = pow(max(0.,1.-abs(dot(n,v))),4.);
    float sheen = uGlow*(.3+.7*vLight)*(.8*film+.2*graze*(.3+back)+.02*front);
    float value = .0035+glow+sheen*(.4+.6*leaf.g)+uLine*vLine*(.35+.9*leaf.g);
    float T = exp(-uHaze*max(0.,vDepth-uClear));
    frag = vec4(value*T,T,1./max(vDepth,.05),a);
    #endif
}
