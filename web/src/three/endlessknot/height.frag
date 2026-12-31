precision highp float;
in vec3 vAt;
out vec4 frag;
void main() { frag = vec4(vAt.z+4.,0.,0.,1.); }
