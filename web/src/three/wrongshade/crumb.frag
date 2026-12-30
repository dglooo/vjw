precision highp float;
in vec3 vAt;
uniform float uFlat;
uniform vec2 uCoat;
out vec4 frag;
void main() {
    float z = dot(vAt-uEyeAt,uLook[2]);
    if (uFlat > .5) { frag = seen(uShade,0.,z); return; }
    vec3 n = normalize(cross(dFdx(vAt),dFdy(vAt)));
    if (dot(n,uEyeAt-vAt) < 0.) n = -n;
    frag = seen(.95*uCoat.x*(max(dot(n,uSun),0.)*sunlight(vAt,-1.)+2.*uShade),0.,z);
}
