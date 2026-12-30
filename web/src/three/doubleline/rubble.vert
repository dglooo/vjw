in vec3 position;
out vec3 vP;
out float vG;
void main(){
    int id = gl_InstanceID;
    vec4 s=texelFetch(uNoise,ivec2(id%256,id/256),0);
    vec4 t=texelFetch(uNoise,ivec2(id%256,121+id/256),0);
    bool broken = id%6 < 2;
    float radius = broken ? .009+.066*pow(t.x,6.) : .002+.032*pow(t.x,6.);
    float x=-3.93+6.7*s.x, z=-2.2+13.*s.y;
    if (id%6==0) z=10.81-.14*s.y;
    if (id%6==1) x=2.76-.11*t.y;
    vec3 p=deck(x,z,broken ? .135*s.z : 0.);
    vec3 q=position*(.81+.2*sin(position.zxy*7.+t.z*7.));
    q.xz=mat2(cos(s.z*6.),sin(s.z*6.),-sin(s.z*6.),cos(s.z*6.))*q.xz;
    q*=vec3(1.,.48+.39*s.w,1.+s.w*.43);
    q+=.16*sin(4.*q.zxy+s.y*5.);
    if (broken && t.w>.97) {
        float life = fract(t.y+uSim*(.52+s.w*.4));
        p.y-=4.*life*life;
        radius *= (1.-smoothstep(.52,.96,life))*.56;
    }
    vP=p+q*radius;
    vG=t.z;
    gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
}
