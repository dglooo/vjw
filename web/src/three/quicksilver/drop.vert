precision highp float;
in vec3 position;
in vec4 aAt, aTurn; // middle and size, how it is turned
in vec2 aKind; // 0 bead … 1 cube, how far it is drawn out
uniform float uMirror;
flat out vec4 vAt, vTurn;
flat out vec2 vKind;
void main() {
    vec3 at = aAt.xyz-uEyeAt;
    at.y -= uMirror*2.*aAt.y;
    vec3 v = at*uLook; // right, up, ahead
    float r = aAt.w*(1.9+uMirror*.6), z = max(v.z,.02);
    gl_Position = vec4(v.xy+position.xy*r*vec2(1.,1.+uMirror*1.4)*(1.+length(v.xy)/z*.3),0.,z);
    gl_Position.xy /= uTan;
    if (aAt.w <= 0. || v.z < .02) gl_Position = vec4(9.,9.,9.,1.);
    vAt = aAt;
    vTurn = aTurn;
    vKind = aKind;
}
