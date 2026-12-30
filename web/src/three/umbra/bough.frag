// Needles let a little of the light behind them through.
precision highp float;
uniform float uMirror;
in vec3 vP;
out vec4 frag;
void main() {
    vec3 d = normalize(vP-uEyeAt), p = vec3(vP.x,abs(vP.y),vP.z);
    frag = kept(.05*glow(d)*(.2+.8*lit(p,.6))*uRed,step(0.,vP.y)*step(0.,uMirror),vP);
}
