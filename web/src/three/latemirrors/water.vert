precision highp float;
uniform mat3 uLook;
uniform vec3 uEyeAt;
uniform vec2 uTan;
in vec3 position;
out vec3 vWorld;
void main() {
    vWorld = vec3(position.x*40.,0.,position.y*40.-20.);
    vec3 d = vWorld-uEyeAt, p = vec3(dot(d,uLook[0]),dot(d,uLook[1]),dot(d,uLook[2]));
    const float NEAR = .12, FAR = 60.;
    gl_Position = vec4(p.xy/uTan,(p.z*(FAR+NEAR)-2.*FAR*NEAR)/(FAR-NEAR),p.z);
}
