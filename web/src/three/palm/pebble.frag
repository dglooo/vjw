precision highp float;
in vec3 vRock;
out vec4 color;

void main() {
    vec3 n=normalize(cross(dFdx(vRock),dFdy(vRock)));
    float rim=max(0.,dot(n,vec3(-.52,.73,-.43)));
    color=vec4(vec3(.017,.038,.077)+vec3(.52,.73,1.)*(.15*rim+.95*rim*rim),1.);
}
