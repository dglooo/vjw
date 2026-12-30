precision highp float;
uniform float uAcid;
flat in float vGrit;
in vec2 vPut;
in vec3 vP;
out vec4 frag;
void main() {
    if (dot(vPut,vPut) > 1.) discard;
    // Black oil: a glint of the cold light above, the acid light below.
    float glint = smoothstep(.5,.0,length(vPut-vec2(-.3,.35))), z = dot(vP-uEyeAt,uLook[2]);
    frag = seen(.02+mix(1.6*glint,.3,vGrit),uAcid*mix(1.1*smoothstep(.1,-.8,vPut.y),.05,vGrit),z);
}
