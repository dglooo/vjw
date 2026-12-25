precision highp float;
in float vRed;
out vec4 frag;
void main() {
  frag=vec4(vRed,.003,.004,1.);
}
