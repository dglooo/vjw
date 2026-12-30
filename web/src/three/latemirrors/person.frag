precision highp float;
uniform sampler2D uNowHim;
uniform vec3 uEyeAt;
uniform vec4 uKey; // how strong the side lamp, the front, the lamp behind him; there or not
uniform float uTrace, uFlip;
in vec2 vM;
in vec3 vWorld;
layout(location=0) out vec4 frag;
void main() {
    vec4 p = texture(uNowHim,vec2(vM.x/2.4+.5,vM.y/2.1));
    float a = p.g*uKey.w;
    if (uTrace > .5) { // how far he is, for the lens and the mist
        if (a < .5) discard;
        frag = vec4(0.,0.,0.,length(vec3(uEyeAt.x,uEyeAt.y*uFlip,uEyeAt.z)-vWorld));
        return;
    }
    if (a < .004) discard;
    vec3 c = vec3(.88,.97,1.)*(p.r*uKey.x+p.a*uKey.y+p.b*uKey.z);
    frag = vec4(c*a,a);
}
