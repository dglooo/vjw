// РАЗРЯД · one step of the channel, turned to the lens. It writhes by place, so every fork stays on its branch.
precision highp float;
uniform vec2 uRes;
uniform float uFront, uLive, uAge, uWrithe, uThick, uBreak;
uniform vec2 uSurge; // where it is on its way, how strong
uniform vec3 uShiftA, uShiftB; // the spheres have moved since it struck
uniform vec4 uStood; // where the lens stood then; 1 = the bolt runs into it
in vec3 position;
in vec4 aFrom, aTo, aFork; // place and power; leader time, 1 = a fork, how far along it, its phase
out vec2 vLocal;
flat out vec4 vChannel; // length, core, halo, how much of the core is blur, in pixels
flat out vec2 vBright;
vec3 stir(vec3 p) {
    float air = smoothstep(0.,.3,min(length(p-uA.xyz+uShiftA)-uA.w,length(p-uB.xyz+uShiftB)-uB.w));
    vec3 w = .5*sin(p.yzx*vec3(5.1,4.3,4.7)+uLive*vec3(2.1,-1.7,1.9))+.27*sin(p.zxy*vec3(11.,13.,12.)+uLive*vec3(-4.1,3.6,4.4))+.1*sin(p.yzx*39.+uLive*vec3(9.,-8.,11.));
    // Its end stays at the lens, out of sight.
    float by = uStood.w*smoothstep(1.1,.3,length(p-uStood.xyz));
    return p+w*uWrithe*air*(1.-.6*by)+(uEyeAt-uStood.xyz)*by+mix(uShiftA,uShiftB,clamp((p.x-uA.x-uA.w+uShiftA.x)/(uB.x-uB.w-uShiftB.x-uA.x-uA.w+uShiftA.x),0.,1.));
}
void main() {
    vec3 a = stir(aFrom.xyz), b = stir(aTo.xyz), va = seen(a), vb = seen(b);
    // Forks grow and die back, each in its own time. At the blow they are all there.
    float reach = mix(1.3,.85+.55*sin(uLive*(1.3+2.6*aFork.w)+aFork.w*43.),smoothstep(.12,.9,uAge));
    float there = smoothstep(uFront+.004,uFront-.02,aFork.x)*mix(1.,smoothstep(-.02,.1,reach-aFork.z),aFork.y)*smoothstep(uBreak-.12,uBreak,abs(aFork.x-.5)*2.+.001);
    // On a kick a surge runs along the channel, from the copper to the steel.
    float run = (aFork.x-uSurge.x)*11., surge = uSurge.y*exp(-run*run)*(1.-.5*aFork.y);
    float still = .5*(aFrom.w+aTo.w), q = still*(1.+surge), z = .03;
    if (va.z<z && vb.z>z) va = mix(va,vb,(z-va.z)/(vb.z-va.z));
    if (vb.z<z && va.z>z) vb = mix(vb,va,(z-vb.z)/(va.z-vb.z));
    float mid = .5*(va.z+vb.z), px = uRes.y*.5/(uTan.y*max(mid,z)), wide = (.0008+.0165*q*q)*uThick*px, coc = min(blur(mid),.011*uRes.y), thin = max(wide,.55), core = thin+coc;
    there *= mix(1.,smoothstep(.12,.7,mid),aFork.y);
    there *= open(.5*(a+b),uA)*open(.5*(a+b),uB)*smoothstep(z,.1,mid);
    vec2 pa = onto(va)*uRes*.5, pb = onto(vb)*uRes*.5, d = pb-pa;
    float span = length(d), halo = px*(.003+.002*uThick+still*still*(.029+.04*uThick))+1.2;
    vec2 dir = span > .001 ? d/span : vec2(1.,0.);
    // It is hottest where it stands on the metal.
    float foot = (1.-aFork.y)*(smoothstep(.035,0.,aFork.x)+smoothstep(.965,1.,aFork.x));
    float touch = exp(-70.*max(0.,min(length(b-uA.xyz)-uA.w,length(b-uB.xyz)-uB.w)));
    halo = halo*(1.+1.3*foot)+.007*px*touch;
    vBright = (1.+.8*foot)*vec2((1.6+16.*q)*min(1.,.4+wide/.8)*thin/core,(.16+1.05*q)*(1.+1.1*touch))*there;
    vChannel = vec4(span,core,halo,coc);
    float r = core+2.6*halo+1.;
    vLocal = r*position.xy+vec2(span*(.5+.5*position.x),0.);
    gl_Position = there < .004 || max(va.z,vb.z) <= z || r > uRes.y ? vec4(2.,2.,2.,1.) : vec4(2.*(pa+mat2(dir,vec2(-dir.y,dir.x))*vLocal)/uRes,0.,1.);
}
