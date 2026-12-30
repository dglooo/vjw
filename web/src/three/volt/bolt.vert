// АТЛЕТИКА ЗВУКА · DJ Разряд · one straight piece of the current, turned to the lens. Built with current.glsl.
precision highp float;
precision highp int;
uniform sampler2D uDeep; // .a = how far the room is there
uniform vec4 uArc[SLOTS], uRun[SLOTS]; // the channel, where the leader is, tail, girth · its branches, the older strokes beside it, how torn it is, which colour
uniform vec3 uPull[4], uTint[2]; // how far both ends of a strike have moved since it hit
in vec3 position;
in vec4 aFrom, aTo, aFork; // place and power; leader time, what it is, how far along its branch, a die
out vec2 vLocal;
flat out vec4 vChannel; // length, core, halo, how much of the core is blur, in pixels
flat out vec3 vBright; // core, halo, how white it may be
flat out vec3 vTint;
void main() {
    int id = gl_InstanceID, slot = id < 2*GREAT ? id/GREAT : 2+(id-2*GREAT)/SMALL;
    vec4 arc = uArc[slot], run = uRun[slot];
    vec3 pull = slot < 2 ? mix(uPull[2*slot],uPull[2*slot+1],clamp(aFork.x,0.,1.)) : vec3(0.);
    vec3 va = seen((aFrom.xyz+pull)*vec3(1.,uFlip,1.)), vb = seen((aTo.xyz+pull)*vec3(1.,uFlip,1.));
    vec2 now = burns(arc,run,aFork,slot);
    float q = .5*(aFrom.w+aTo.w)*arc.w, z = .03, own = now.x, there = now.y*step(.0005,aFrom.w);
    if (va.z<z && vb.z>z) va = mix(va,vb,(z-va.z)/(vb.z-va.z));
    if (vb.z<z && va.z>z) vb = mix(vb,va,(z-vb.z)/(va.z-vb.z));
    float mid = .5*(va.z+vb.z), px = uRes.y*.5/(uTan.y*max(mid,z)), wide = (.0009+.0066*q)*(.65+.5*min(own,1.4))*px, coc = min(blur(mid),.02*uRes.y), thin = max(wide,.5), core = thin+coc;
    vec2 pa = onto(va)*uRes*.5, pb = onto(vb)*uRes*.5, d = pb-pa;
#ifdef ROOM
    // The letters and the person stand in front of it, or they do not.
    float deep = textureLod(uDeep,(.5*(pa+pb))/uRes+.5,0.).a;
    there *= smoothstep(-.05,.01,deep-length(.5*(va+vb))+.02);
#endif
    there *= smoothstep(z,.25,mid);
    float span = length(d), halo = px*(.0012+.003*q+.011*q*q*own)+1.;
    vec2 dir = span > .001 ? d/span : vec2(1.,0.);
    vBright = vec3((.9+11.*q)*min(1.,.4+wide/.8)*thin/core,.1+.6*q,q)*vec3(own*there,own*there,1.);
    vChannel = vec4(span,core,halo,coc);
    vTint = mix(uTint[0],uTint[1],run.w);
    float r = core+2.6*halo+1.;
    vLocal = r*position.xy+vec2(span*(.5+.5*position.x),0.);
    vec2 at = 2.*(pa+mat2(dir,vec2(-dir.y,dir.x))*vLocal)/uRes;
    gl_Position = there*own < .002 || max(va.z,vb.z) <= z || r > uRes.y ? vec4(2.,2.,2.,1.) : vec4(at*mid,mid*1.0017-.1,mid);
}
