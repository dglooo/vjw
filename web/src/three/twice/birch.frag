precision highp float;
uniform vec3 cameraPosition;
in vec3 vP, vN;
in vec4 vBark;
in float vDepth;
out vec4 frag;
void main() {
    vec3 v = EYE-vP;
    float D = length(v), inv = 1./max(vDepth,.03);
    v /= D;
    vec2 q = vec2(vBark.x*9.+vBark.z*71.,vBark.y);
    vec4 big = noiseAt(q*vec2(.7,1.6)), band = noiseAt(q*vec2(2.3,9.)+big.rg*vec2(3.,1.)), fine = noiseAt(q*vec2(9.,43.));
    // White paper bark, black lips across it, a rough black foot.
    float lip = smoothstep(.71,.77,band.r*(.72+.42*big.g)+.06*fine.b), scar = smoothstep(.7,.82,big.b+.2*fine.r), foot = smoothstep(.9,.0,vBark.y+.6*big.r-.3);
    float pale = mix(.62+.3*fine.g,.05,max(max(lip,scar),foot));
    vec3 n = normalize(vN+vec3(0.,.5*(band.r-.5),0.)+.25*(fine.rgb-.5));
    vec2 c = 3.6*pale*lit(vP,n,.02)+air(EYE,-v,D);
    frag = vec4(c,(c.x+c.y)*inv,inv);
}
