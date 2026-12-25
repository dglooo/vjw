precision highp float;
uniform mat4 modelViewMatrix,projectionMatrix;
uniform mat4 uHead;
uniform float uHeight,uClock,uFlow,uWave,uOpen,uWake,uGust,uFlutter,uSnare,uWind;
out vec4 vSeed;
out vec3 vPos;
out vec2 vLeaf;

mat2 turn(float a) {
    return mat2(cos(a),sin(a),-sin(a),cos(a));
}
void main() {
    int id=gl_VertexID;
#ifdef LEAF
    // Six stations on either side of a curved vein. All 24 triangles of a
    // leaf share one flight and spin, including those nearest to the lens.
    int k=id%6, strip=(id/6)%12;
    float u=float(strip/6)-1.+float(k==1 || k==2 || k==4);
    float v=(float(strip%6)+float(k==2 || k==4 || k==5))/6.;
    id/=72;
    vLeaf=vec2(u,v);
#endif
    float i=float(id);
    vec4 h=fract(i*vec4(.1271,.1037,.1172,.1614)+.41);
    h+=dot(h,h.wxyz+26.7);
    h=fract((h.xyzw+h.zwxy)*h.yzxw);
    float a=6.283*h.x;
    float x,y,z,opacity;
    float t=.43*uClock+.62*uFlow;
#ifdef LEAF
    float f=fract(h.y+(.089+.074*h.w)*t);
    float w=a+(1.7+h.w)*t;
    float sway=sin(w+3.2*f);
    x=-276.+2081.*h.x+(299.*f+61.*sway)*uWind;
    y=-218.+1391.*f+23.*cos(w*.77);
    z=-627.+2616.*h.z+96.*sin(.59*w);
    opacity=i<34. ? 1. : uWake*.77;
    if (i>=84.) {
        float q=clamp((uWave-.21*h.y-.02)*(.86+.42*h.z),0.,1.);
        float side=h.x<.5 ? -1. : 1.;
        x=929.+(137.+416.*h.y)*side+q*(452.*(h.z-.38)+161.*side+112.*sin(w));
        y=-39.+273.*h.w+169.*h.z+q*(1304.*q-234.*h.y+79.*cos(a));
        z=249.+932.*fract(h.x*3.13)+q*(295.+519.*h.z);
        opacity=smoothstep(.0,.115,q)*(1.-smoothstep(.71,1.,q));
    }
    float blade=sin(v*3.14159);
    float size=(3.7+7.7*h.w)*(1.-.62*z/2600.);
    vec3 local=vec3(u*(.036+.55*blade),2.7*(v-.5),.36*abs(u)*blade+.63*(v-.5)*(v-.5));
    local.xy=turn(.24*uGust*sway)*local.xy;
    local.yz=turn(w+.29*uFlutter)*local.yz;
    local.xz=turn(2.*a+2.1*t)*local.xz;
    local.xy=turn(.8*w+1.1*sway+.18*uSnare)*local.xy;
    local*=size;
#elif defined(FOG)
    float f=fract(h.x+.037*t);
    x=-207.+2068.*f;
    y=511.+242.*h.y+68.*cos(a+.48*t)-103.*uWake;
    z=-392.+1635.*h.z;
    float diameter=221.+281.*h.w;
    opacity=(.057+.048*uWake+.055*uGust)*sin(3.14159*f);
    float head=uHead[3].z;
    if (i<3.) {
        // The bent jaw passes between the rear bank and the closer wisps.
        float q=fract(t*.14+i/3.);
        x=657.+561.*q;
        y=582.+24.*sin(a+t)+13.*i;
        z=max(1350.,head+320.);
        diameter=183.+36.*h.w;
        opacity=.38*uWake*sin(3.14159*q);
    } else {
        // A flat mist sprite would slice a contour through the jaw. Clear
        // the entire rotating head and fade through zero as it passes.
        float gap=z-head;
        opacity*=smoothstep(0.,270.,abs(gap));
        z=head+(gap<0. ? -1. : 1.)*max(320.,abs(gap));
    }
#else
    float f=fract(h.y+(.55+.28*h.w)*t);
    x=-401.+2411.*h.x+(133.*f+28.*sin(2.*t+a))*uWind;
    y=-127.+1262.*f;
    z=-150.+2260.*h.z;
    float diameter=1.75+6.9*h.w;
    opacity=.09+.26*h.z*h.w;
#endif
    vec3 pos=vec3((vec2(x,y)-vec2(836.,470.5))*vec2(1.,-1.)*(1.-z/2600.),z);
#ifdef LEAF
    pos+=local;
#endif
    gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
#ifndef LEAF
    gl_PointSize=clamp(.5*diameter*projectionMatrix[1][1]*uHeight/gl_Position.w,2.,454.);
#endif
    vSeed=vec4(h.xyz,opacity);
    vPos=pos;
}
