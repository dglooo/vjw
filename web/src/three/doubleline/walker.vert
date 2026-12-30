in vec3 position, normal, aBones;
uniform vec4 uBones[141];
uniform float uMirror;
out vec3 vP, vN, vLocal;
vec3 carry(vec4 p, float bone) {
    int i=3*int(bone+.5);
    return vec3(dot(uBones[i],p),dot(uBones[i+1],p),dot(uBones[i+2],p));
}
vec3 skin(vec4 p) { return mix(carry(p,aBones.x),carry(p,aBones.y),aBones.z); }
void main(){
    vP = skin(vec4(position,1.));
    vLocal=position;
    vN = skin(vec4(normal,0.));
    gl_Position=projectionMatrix*viewMatrix*vec4(vP*vec3(1.,uMirror,1.),1.);
}
