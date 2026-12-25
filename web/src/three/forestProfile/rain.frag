precision highp float;
in vec3 vDrop;
out vec4 frag;
void main() {
    vec2 p = gl_PointCoord-.5;
    p.x += p.y*vDrop.x;
    float a = exp2(-dot(p*p,vec2(1406.+751.*vDrop.z,11.)));
    frag = vec4(.55+.31*vDrop.z,0.,0.,vDrop.y*a);
}
