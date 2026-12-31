in vec3 position;
in vec4 aBead; // place, size
in vec2 aLife; // heat, number
uniform vec3 uEyeAt;
uniform mat3 uLook;
uniform vec2 uTan;
out vec2 vQ;
out vec3 vAt;
out vec2 vLife;
void main() {
    vQ = position.xy*1.15;
    vLife = aLife;
    vec3 v = transpose(uLook)*(aBead.xyz-uEyeAt);
    v.xy += vQ*aBead.w;
    vAt = aBead.xyz;
    gl_Position = aBead.w <= 0. || v.z < .1 ? vec4(2.,2.,2.,1.) : vec4(v.xy/uTan,1.0007*v.z-.04,v.z);
}
