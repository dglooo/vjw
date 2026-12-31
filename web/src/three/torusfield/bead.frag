#version 300 es
// ТОР · one bead: a hard disc of light with a white heart; out of focus, an even soft disc.
precision highp float;
in vec4 vLight;
in float vEdge;
in vec2 vPut;
out vec4 frag;
void main() {
#ifdef QUAD
    float r = length(vPut);
#else
    float r = length(gl_PointCoord*2.-1.);
#endif
    if (r >= 1.) discard;
    frag = vec4(vLight.rgb*smoothstep(1.,vEdge,r)+vLight.a*exp(-r*r*7.),1.);
}
