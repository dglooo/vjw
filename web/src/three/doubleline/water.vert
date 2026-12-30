in vec3 position;
uniform float uHit, uSpray, uAge;
uniform vec2 uFeet, uRes;
out vec3 vLight;
out vec2 vUv;
out float vA;

// World-space rain, streams leaving the broken lip, and ballistic spray at the boot and paint.
void main(){
    int id = gl_InstanceID;
    vec4 s=texelFetch(uNoise,ivec2(id%256,id/256),0);
    vec4 t=texelFetch(uNoise,ivec2(id%256,121+id/256),0);
    vec3 p, motion;
    float width = .0021+.0024*t.x, alpha=.145+.4*pow(t.z,6.);
    vec3 light=vec3(.8,.82,.89);
    int kind=id%20;
    if(kind<13){
        float life=fract(s.z+.9*uSim*(.86+.24*t.x));
        p=vec3(s.x*9.-5.,4.7*(1.-life),s.y*10.-3.);
        p.z+=.14*life;
        motion=vec3(0.,-.017-.092*s.w,.003);
        alpha*=.69+.48*s.w;
        light=mix(vec3(1.,.5,.24),vec3(.63,.75,.84),smoothstep(.0,1.9,p.z));
    } else if(kind<16) {
        int seat= int(s.x*116.);
        vec4 a=texelFetch(uNoise,ivec2(seat,201),0);
        float life=fract(s.y+uSim*(.87+.54*a.z));
        p=deck(-3.9+6.63*a.x,10.79-.06*a.w,.063);
        p.y-=4.1*life*life;
        p.z+=.008*sin(life*13.+s.w*4.)+.035*life;
        motion=vec3(0.,-.024-.37*life*t.w,0.);
        width*=.38+.78*t.y;
        alpha=(.186+.72*pow(t.z,3.))*smoothstep(.67,.94,uCurl)*(1.-smoothstep(.12,.85,life));
        light=mix(vec3(1.,.45,.21),vec3(.85,.85,.93),t.y);
    } else {
        bool painted = kind==19;
        float birth = painted ? uSpray : min(uHit,uAge*.56);
        float age=clamp(birth-.053*s.x,0.,.63);
        float theta=t.z*6.28;
        float speed=(painted ? .82 : 1.77)*(.42+.71*s.z);
        vec3 v=vec3(cos(theta)*speed,.39+t.y*(painted ? 1.68 : 2.31),sin(theta)*speed+.57);
        vec3 source=painted ? deck(-.69,.9+1.36*t.x,0.) : vec3(-.1+.14*(t.w-.5),.018,uFeet.x-.066+.29*s.y);
        p=source+v*age;
        p.y-=4.91*age*age;
        motion=(v-vec3(0.,9.82*age,0.))*(.004+.014*t.x*t.x);
        width*=.66+.63*s.z;
        alpha=(.21+.69*t.z)*(1.-smoothstep(.28,.59,birth))*smoothstep(0.,.023,age);
        if(!painted) alpha*=mix(.5,1.2,smoothstep(1.4,3.7,length(cameraPosition-p)));
        light=vec3(1.,.89,.82);
    }
    vUv=position.xy*2.;
    vec3 side=normalize(cross(motion,cameraPosition-p));
    float w=max(width,.72*distance(cameraPosition,p)/uRes.y);
    vA=alpha*(width/w)*smoothstep(.0,.08,p.y+.022);
    vLight=light;
    gl_Position=projectionMatrix*viewMatrix*vec4(p+position.x*w*side+position.y*motion,1.);
}
