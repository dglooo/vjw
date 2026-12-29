uniform vec4 uStrokes;
uniform float uHeight,uForce,uSnare;
out vec3 vSpeck;

void main() {
    float i=float(gl_VertexID);
    vec4 h=fract(i*vec4(.1031,.11369,.13787,.1099)+.142);
    h+=dot(h,h.wzxy+19.19);
    h=fract((h.xyzw+h.zwxy)*h.ywzx);
    float phase=6.283*h.z;
    float size,opacity,f;
    vec3 p;
    int group=gl_VertexID%1000;
    if(group>=768) {
        // Flurries in front of and behind the forest have independent parallax.
        float depth=748.+h.w*2971.;
        float wind=sin(.43*uFlow+phase);
        vec2 offset=fract(h.xy-vec2((.016+.005*h.z)*uFlow,(.057+.037*h.z)*uClock));
        p=vec3((offset-.5)*vec2(1.11,.59)*depth,2600.-depth);
        p.xy+=vec2(28.*wind-13.*uWind,7.*sin(i+uClock)+17.*uSnare*h.z);
        size=(1.+4.*pow(h.y,5.))*1850./depth;
        opacity=(.13+.61*pow(h.x,6.))*(.67+.64*uWind)*smoothstep(.02,.11,offset.y);
        f=.7;
    } else {
        int outlet=int(9.998*h.x);
        vec4 vent=vents[outlet];
        bool spill=group<248;
        bool kick=group>=744;
        float age=1.39*fract(h.y+uClock*(.593+.178*h.w));
        if(kick) age=clamp(uStrokes[gl_VertexID%4]-.11*h.y,0.,1.35);
        if(spill) vent=vec4(626.+(h.z-.5)*42.,448.,141.,0.);
        float lift=release(age);
        float shower=max(0.,lift-release(age+.35));
        float falloff=1.-smoothstep(.61,1.34,age);
        opacity=smoothstep(.02,.18,age)*falloff;
        float gust=sin(6.*(age-uClock)+7.*h.x);
        float spread=(spill?26.:12.)*age*(1.+.29*uBass+.52*uSnare+2.3*shower);
        p=pour(vent.xyz,vent.w,age);
        p.x+=(spill?-29.:-6.)*age+spread*(2.*h.w-1.+.13*gust);
        p.y+=spread*(1.-h.z)*1.6;
        p.z+=spread*sin(phase)*2.;
        f=.64+.26*h.w;
        size=1.2+3.2*pow(h.w,4.);
        opacity*=min(1.,(.39+.42*lift+.17*uBass+2.9*shower)*(.15+.96*h.z));
        if(spill) {
            size*=1.63;
            opacity*=.38;
        }
        if(kick) opacity*=uForce;
    }
    vec4 eye=modelViewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*eye;
    gl_PointSize=clamp(uHeight/976.*size,1.,27.);
    vSpeck=vec3(clamp(opacity,0.,1.),f,group>=768 ? 1.33 : 1.);
}
