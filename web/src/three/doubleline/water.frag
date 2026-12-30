in vec3 vLight;
in vec2 vUv;
in float vA;
out vec4 frag;
void main() {
    float beam=1.-smoothstep(.09,1.3,dot(vUv,vUv));
    frag=vec4(vLight,vA*beam);
}
