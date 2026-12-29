precision highp float;
uniform sampler2D uHazed;
uniform vec2 uRes;
in vec2 vUv;
in float vPower, vDepth;
out vec4 frag;
void main() {
    if (textureLod(uHazed,gl_FragCoord.xy/uRes,0.).b<vDepth) discard;
    float a = (1.-4.*vUv.x*vUv.x)*(1.-4.*vUv.y*vUv.y);
    frag = vec4(vec3(vPower*max(0.,a)),0.);
}
