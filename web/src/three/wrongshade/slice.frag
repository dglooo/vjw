precision highp float;
in vec3 vAt;
out vec4 frag;
void main() { frag = seen(0.,1.,dot(vAt-uEyeAt,uLook[2])); }
