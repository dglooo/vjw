precision highp float;
in vec3 vDrop;
out vec4 frag;
void main() {
    vec2 p = gl_PointCoord-.5;
    p.x += p.y*vDrop.x;
    float a = exp2(-dot(p*p,vec2(1200.-510.*vDrop.z,11.)));
    frag = vec4(vDrop.y*a,0.,0.,0.);
}
