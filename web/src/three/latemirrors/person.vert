// ОПОЗДАВШИЕ ЗЕРКАЛА · he himself: upright in the water, turned to the lens.
precision highp float;
uniform mat3 uLook;
uniform vec3 uEyeAt, uHeart;
uniform vec2 uTan;
uniform float uFlip, uTall;
in vec3 position;
out vec2 vM;
out vec3 vWorld;
void main() {
    vec2 to = uEyeAt.xz-uHeart.xz;
    vec3 side = normalize(vec3(to.y,0.,-to.x));
    vM = vec2(position.x*1.2,(position.y*.5+.5)*2.1);
    vWorld = uHeart+uTall*(side*vM.x+vec3(0.,vM.y,0.));
    vec3 d = vec3(vWorld.x,vWorld.y*uFlip,vWorld.z)-uEyeAt, p = vec3(dot(d,uLook[0]),dot(d,uLook[1]),dot(d,uLook[2]));
    const float NEAR = .12, FAR = 60.;
    gl_Position = vec4(p.xy/uTan,(p.z*(FAR+NEAR)-2.*FAR*NEAR)/(FAR-NEAR),p.z);
}
