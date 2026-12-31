precision highp float;
in vec3 vD;
out vec4 frag;
void main() { frag = vec4(vec3(.72,1.,.88)*vD.z*smoothstep(1.,.2,length(vD.xy)),0.); }
