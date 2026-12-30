precision highp float;
uniform highp sampler2D uWorld;
uniform vec2 uRes;
in vec3 vAt;
in float vZ;
out vec4 frag;
void main() {
    if (textureLod(uWorld,gl_FragCoord.xy/uRes,0.).w > vZ) discard;
    frag = vec4(.34*vAt.z*(1.-vAt.x*vAt.x)*(1.-vAt.y*vAt.y),0.,0.,0.);
}
