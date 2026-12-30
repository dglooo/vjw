// The burnt wood behind the person: black, with a little silver on the lit side.
precision highp float;
uniform vec3 cameraPosition;
in vec3 vP, vN;
in vec2 vBark;
flat in vec4 vTree, vNet;
in float vDepth, vTurn;
out vec4 frag;
void main() {
    if (vTree.w > .5 && vBark.y > vTree.z-.5*pow(noiseAt(vec2(vTurn*2.3+vTree.y*50.,.5)).r,2.)-.25*(1.+cos(vTurn-vTree.y*50.))) discard;
    vec4 big = noiseAt(vBark*vec2(9.,2.3)+vTree.y*99.), fine = noiseAt(vBark*vec2(47.,9.)+big.rg*2.);
    vec3 n = unit(vN+.8*(fine.rgb-.5)+.5*(big.rgb-.5)), v = unit(cameraPosition-vP);
    float sky = .5+.5*dot(n,uLamp), foot = exp(-1.3*vBark.y), T = through(vDepth);
    float ember = uHeat*foot*smoothstep(.66,.8,big.b+.2*(fine.r-.5))*fine.g*fine.g*1.6*smoothstep(.45,.7,fine.b)*step(fract(vTree.y*17.),.3);
    frag = vec4(uGlow*(.012+.06*sky*sky*fine.b*big.g+.1*pow(1.-abs(dot(n,v)),3.)*max(0.,.5-.5*dot(v,uKey)))*T,ember*T,1./max(vDepth,.03),1.);
}
