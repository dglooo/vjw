uniform vec4 uStrokes;
uniform float uForce;
in vec3 position;
out vec3 vRock;

void main() {
    float i=float(gl_InstanceID);
    vec4 h=fract(i*vec4(.1131,.15167,.11987,.1099)+.017);
    h+=dot(h,h.wzxy+19.19);
    h=fract((h.xyzw+h.zwxy)*h.ywzx);
    bool burst=gl_InstanceID%8<4;
    float age=burst?uStrokes[gl_InstanceID%4]-.19*h.w:1.39*fract(h.y+.72*uClock);
    if(age<=0.||age>1.38) {
        gl_Position=vec4(2.,2.,2.,1.);
        return;
    }

    int outlet=int(9.999*h.x*h.x);
    vec4 vent=vents[outlet];
    float phase=6.28*h.z;
    vec3 p=pour(vent.xyz,vent.w,age);
    float scatter=age*(burst?36.:23.);
    p.x+=(h.z-.44)*scatter;
    p.z+=h.y*scatter;
    p.y-=age*h.y*33.;
    float surge=max(0.,release(age)-release(age+.4));
    float weight=(burst?1.21*uForce:.54+.54*uRise)+1.9*surge;
    float radius=(1.4+7.6*pow(h.w,5.))*weight*smoothstep(0.,.143,age)*(1.-smoothstep(.87,1.38,age));
    vec3 shape=position*vec3(.61+.52*h.x,1.19,.82);
    shape.yz=turn(phase+age*5.53)*shape.yz;
    shape.xy=turn(phase*.73-age*4.19)*shape.xy;
    vRock=p+shape*radius;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(vRock,1.);
}
