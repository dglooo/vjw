in vec3 position, aRest;
in vec4 aSeed, aCut;
uniform float uMirror, uSim;
uniform vec4 uBones[141];
out vec3 vP, vN, vLocal;
vec3 hair(float t) {
    vec3 normal=normalize(aRest-vec3(0.,1.686,-.026));
    vec3 root=aRest+(.024*sin(3.14*t)-.002)*normal;
    vec4 q=vec4(root,1.);
    vec3 p=vec3(dot(q,uBones[12]),dot(q,uBones[13]),dot(q,uBones[14]));
    vec3 wind = vec3(.03*(aSeed.x-.5),.014*sin(3.4*uSim+7.*aSeed.x),-.034+.024*cos(4.*uSim+aSeed.y*6.3));
    p+=vec3(.008*sign(root.x),.018,-.029)*sin(2.5*t);
    p+=t*wind+t*vec3(.045*(aSeed.x-.5),-(.066+aCut.z*.18)*t,-.024);
    p+=.017*t*sin(vec3(2.,3.,4.)*aSeed.x+t*13.+aSeed.z*7.+uSim);
    return p;
}
void main(){
    float t=position.y+.5;
    vLocal=aRest;
    vP=hair(t);
    vec3 tangent=normalize(hair(t+.02)-vP);
    vec3 side=normalize(cross(tangent,cameraPosition-vP));
    vN=normalize(cross(side,tangent)+.34*side);
    vec3 p=vP+side*position.x*(.0016+.0039*aSeed.w)*(1.-t*t);
    gl_Position=projectionMatrix*viewMatrix*vec4(p*vec3(1.,uMirror,1.),1.);
}
