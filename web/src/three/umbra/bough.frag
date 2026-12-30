// Needles let a little of the light behind them through.
precision highp float;
uniform float uMirror;
in vec3 vP;
out vec4 frag;
void main() { frag = kept(.035*glow(normalize(vP-uEyeAt))*uRed,step(0.,vP.y)*step(0.,uMirror),vP); }
