precision highp float;
in vec2 vQuad;
flat in vec4 vTint;
out vec4 colour;
void main() {
    float disc = 1.-smoothstep(.35,1.,length(vQuad)), tail = clamp(.5+.5*vQuad.y,0.,1.);
    float streak = max(0.,1.-abs(vQuad.x)/max(.06,1.-tail))*(1.-tail)*smoothstep(0.,.12,tail);
    vec3 c = vTint.rgb*mix(streak,disc,vTint.a);
    colour = vec4(c/(1.+max(c.r,max(c.g,c.b))),0.);
}
