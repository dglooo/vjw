precision highp float;
in vec3 vHair;
in vec2 vLit;
in float vOver;
out vec4 frag;
void main() {
    if (vOver < 0.) discard; // under the water nobody sees it
#ifdef HEART
    frag = vec4(0.,0.,1./vHair.z,1.);
#else
    float dither = fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))), curve = sqrt(max(0.,1.-vHair.x*vHair.x)); // round, though it is a flat strip
    frag = vec4(vLit*vec2(.35+.65*curve,curve),1./vHair.z,clamp(vHair.y+.12*(dither-.5),0.,1.));
#endif
}
