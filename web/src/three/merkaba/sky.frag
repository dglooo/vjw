uniform vec2 uRes, uTan;
uniform mat3 uLook;
out vec4 frag;
void main() { frag = vec4(sky(normalize(uLook*vec3((gl_FragCoord.xy/uRes*2.-1.)*uTan,1.))),1.); }
