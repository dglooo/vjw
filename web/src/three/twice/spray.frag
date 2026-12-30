precision highp float;
uniform vec2 uGain;
uniform float uSide;
centroid in vec2 vUv;
centroid in float vDepth, vLight;
out vec4 frag;
void main() {
    float r = dot(vUv,vUv), a = smoothstep(1.,.5,r)*vLight, inv = 1./max(vDepth,.03);
    if (a < .003) discard;
    vec2 c = (uSide < 0. ? vec2(uGain.x,0.) : vec2(0.,uGain.y))*a*2.4;
    frag = vec4(c,(c.x+c.y)*inv,0.);
}
