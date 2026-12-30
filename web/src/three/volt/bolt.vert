// АТЛЕТИКА ЗВУКА · DJ Разряд · one step of the current, turned to the lens (РАЗРЯД, three/arcflash/bolt.vert, here for any route and two colours).
precision highp float;
precision highp int;
uniform sampler2D uDeep; // .a = how far the room is there
uniform float uClock, uBreak, uGirth;
uniform vec4 uArc[SLOTS], uRun[SLOTS]; // light, leader, tail, girth · where the pulse is, how strong, how it writhes, which colour
uniform vec3 uPull[4], uTint[2]; // how far the contacts of the two bundles have moved since it struck
in vec3 position;
in vec4 aFrom, aTo, aFork; // place and power; leader time, 1 = a fork, how far along it, its phase
out vec2 vLocal;
flat out vec4 vChannel; // length, core, halo, how much of the core is blur, in pixels
flat out vec3 vBright; // core, halo, how white it may be
flat out vec3 vTint;
vec3 stir(vec3 p, float x, int slot, float wild) {
    vec3 w = .5*sin(p.yzx*vec3(5.1,4.3,4.7)+uClock*vec3(2.1,-1.7,1.9))+.27*sin(p.zxy*vec3(11.,13.,12.)+uClock*vec3(-4.1,3.6,4.4))+.1*sin(p.yzx*39.+uClock*vec3(9.,-8.,11.));
    p += w*wild*smoothstep(0.,.14,x)*smoothstep(1.,.86,x);
    return slot < 2 ? p+mix(uPull[2*slot],uPull[2*slot+1],clamp(x,0.,1.)) : p;
}
void main() {
    int id = gl_InstanceID, slot = id < 2*GREAT ? id/GREAT : 2+(id-2*GREAT)/SMALL;
    vec4 arc = uArc[slot], run = uRun[slot];
    vec3 a = stir(aFrom.xyz,aFork.x,slot,run.z), b = stir(aTo.xyz,aFork.x,slot,run.z), va = seen(a*vec3(1.,uFlip,1.)), vb = seen(b*vec3(1.,uFlip,1.));
    // Forks grow and die back, each in its own time.
    float reach = .9+.5*sin(uClock*(1.3+2.6*aFork.w)+aFork.w*43.);
    float there = step(.0005,arc.x*aTo.w)*smoothstep(arc.y+.004,arc.y-.03,aFork.x)*smoothstep(arc.z-.12,arc.z,aFork.x+.0001)*mix(1.,smoothstep(-.02,.14,reach-aFork.z),aFork.y*step(.03,aFork.z))*smoothstep(uBreak-.12,uBreak,abs(aFork.x-.5)*2.+.001);
    // On a kick a pulse runs along the bundle, core, strands and hair together, and hits what stands at its end.
    float d1 = (aFork.x-run.x)*8., pulse = run.y*exp(-d1*d1);
    // The strands are no wires: the current swells and thins along them, and wanders.
    float still = .5*(aFrom.w+aTo.w)*(1.+.45*aFork.y*sin(aFork.z*13.+aFork.w*40.-uClock*7.)), q = still*arc.w*(1.+.85*pulse), z = .03;
    if (va.z<z && vb.z>z) va = mix(va,vb,(z-va.z)/(vb.z-va.z));
    if (vb.z<z && va.z>z) vb = mix(vb,va,(z-vb.z)/(va.z-vb.z));
    float mid = .5*(va.z+vb.z), px = uRes.y*.5/(uTan.y*max(mid,z)), wide = (.0006+.0105*pow(q,1.25))*uGirth*px, coc = min(blur(mid),.02*uRes.y), thin = max(wide,.5), core = thin+coc;
    vec2 pa = onto(va)*uRes*.5, pb = onto(vb)*uRes*.5, d = pb-pa;
#ifdef ROOM
    // The letters and the person stand in front of it, or they do not.
    float deep = textureLod(uDeep,(.5*(pa+pb))/uRes+.5,0.).a;
    there *= smoothstep(-.05,.01,deep-length(.5*(va+vb))+.02);
#endif
    there *= smoothstep(z,.25,mid);
    float span = length(d), halo = px*(.0012+.0045*q+q*q*.013)+1.;
    vec2 dir = span > .001 ? d/span : vec2(1.,0.);
    // It is hottest where it stands on something.
    float foot = (1.-aFork.y)*(smoothstep(.05,0.,aFork.x)+smoothstep(.95,1.,aFork.x));
    halo *= 1.+.3*foot+.5*pulse;
    vBright = vec3((1.+.5*foot+1.1*pulse)*(1.3+11.*q)*min(1.,.4+wide/.8)*thin/core,(.13+.62*q)*(1.+.6*foot+1.3*pulse),1.)*arc.x*there;
    vBright.z = still*(1.+pulse);
    vChannel = vec4(span,core,halo,coc);
    vTint = mix(uTint[0],uTint[1],run.w);
    float r = core+2.6*halo+1.;
    vLocal = r*position.xy+vec2(span*(.5+.5*position.x),0.);
    vec2 at = 2.*(pa+mat2(dir,vec2(-dir.y,dir.x))*vLocal)/uRes;
    gl_Position = there*arc.x < .002 || max(va.z,vb.z) <= z || r > uRes.y ? vec4(2.,2.,2.,1.) : vec4(at*mid,mid*1.0017-.1,mid);
}
