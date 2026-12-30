in vec3 vP;
in float vG;
out vec4 frag;
void main(){
    vec3 n=normalize(cross(dFdx(vP),dFdy(vP)));
    vec3 r=reflect(normalize(vP-cameraPosition),n);
    vec3 light = mix(vec3(.85,.21,.079),vec3(.57,.72,.91),smoothstep(-.3,1.3,vP.z));
    float high=pow(max(dot(r,normalize(vec3(.77,.56,.26))),0.),11.);
    vec3 col=vec3(.049,.038,.036)+light*(.044+.067*n.y+.91*high)*(.52+vG);
    frag=vec4(col,gl_FragCoord.w);
}
