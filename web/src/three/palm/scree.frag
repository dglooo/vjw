precision highp float;
in vec3 vSpeck;
out vec4 color;

void main() {
    vec2 p=gl_PointCoord-.5;
    p.x+=.26*p.y;
    p.x*=vSpeck.z;
    color=vec4(vec3(.68,.82,1.)*vSpeck.y,exp(-12.*dot(p,p))*vSpeck.x);
}
