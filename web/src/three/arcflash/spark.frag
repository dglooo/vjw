precision highp float;
in vec2 vLocal;
flat in vec4 vTint;
flat in vec3 vBody;
out vec4 frag;
void main() {
    float d = length(vLocal-vec2(clamp(vLocal.x,0.,vBody.x),0.));
    frag = vTint*mix(.3,1.,clamp(vLocal.x/max(vBody.x,1.),0.,1.))*smoothstep(vBody.y+vBody.z,vBody.y-vBody.z,d);
}
