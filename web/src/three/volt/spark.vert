// АТЛЕТИКА ЗВУКА · DJ Разряд · molten drops. They leave the contact white, fall with weight, jump on the floor and cool to black.
precision highp float;
precision highp int;
uniform sampler2D uDeep;
uniform vec4 uHit[HITS], uOut[HITS]; // where, seconds of the matter since · which way off the surface, how much
in vec3 position;
out vec2 vLocal;
flat out vec4 vTint;
flat out vec3 vBody;
uvec4 pcg(uvec4 v) {
    v = v*1664525u+1013904223u;
    v += v.yzxy*v.wxyz; v ^= v>>16u; v += v.yzxy*v.wxyz;
    return v;
}
vec4 dice(uint a, uint b) { return vec4(pcg(uvec4(a,b,a^b,a+7u*b))>>8)/16777216.; }
const float G = 8.5, DRAG = 1.5;
/** Thrown from a, after t: it falls and jumps twice. */
vec3 fly(vec3 a, vec3 v, float t, float bounce) {
    vec3 p = a+vec3(v.x,0.,v.z)*(1.-exp(-DRAG*t))/DRAG;
    float y = a.y, u = v.y;
    for (int i=0; i<3; i++) {
        float hit = (u+sqrt(max(0.,u*u+2.*G*max(0.,y))))/G;
        if (t < hit || i == 2) { p.y = i == 2 && t > hit ? 0. : y+u*t-.5*G*t*t; break; }
        t -= hit;
        u = bounce*(G*hit-u);
        y = 0.;
    }
    return p;
}
void main() {
    uint id = uint(gl_InstanceID);
    int h = int(id)%HITS;
    vec4 at = uHit[h], n = uOut[h], r = dice(id,41u+uint(h)), q = dice(id,57u);
    vec3 up = normalize(n.xyz+1e-4), e = normalize(cross(up,vec3(.31,.2,.93))), f = cross(up,e);
    float turn = 6.28319*q.x, open_ = .8*sqrt(q.y), born = r.y < .8 ? .07*r.z : .5*r.z;
    vec3 v = (up*cos(open_)+(e*cos(turn)+f*sin(turn))*sin(open_))*(.6+3.4*q.z*q.z*q.z)+vec3(0.,.3,0.);
    float age = at.w-born, life = .35+1.5*r.w*r.w, t = max(age,0.), show = smoothstep(.01,.05,age)*smoothstep(life,life*.55,age)*step(r.x,n.w);
    vec3 p = fly(at.xyz,v,t,.42*q.w), o = fly(at.xyz,v,max(t-.018,0.),.42*q.w);
    float heat = 1.3*exp(-t*(1.6+3.*r.z)); // white, and red before it lands
    vec3 a = seen(p*vec3(1.,uFlip,1.)), b = seen(o*vec3(1.,uFlip,1.));
    float px = uRes.y*.5/(uTan.y*max(a.z,.03)), coc = min(blur(a.z),.008*uRes.y), big = pow(q.w,10.), w = max((.0005+.0015*big)*px,.4);
    vec2 pa = onto(a)*uRes*.5, pb = onto(b)*uRes*.5, d = pa-pb;
    float span = min(length(d),uRes.y*.22);
    vec2 dir = span > .001 ? normalize(d) : vec2(1.,0.);
#ifdef ROOM
    show *= smoothstep(-.06,.0,textureLod(uDeep,pa/uRes+.5,0.).a-length(a));
#endif
    show *= smoothstep(.06,.5,min(a.z,b.z))*clamp(w*(span+2.*w)/((w+coc)*(span+2.*(w+coc))),0.,1.);
    vec3 fire = ember(heat);
    vTint = vec4(mix(vec3(dot(fire,vec3(.4))),fire,.78)*(.2+1.8*q.x*q.x*q.x)*show,0.);
    vBody = vec3(span,w+coc,.5+.6*coc);
    float s = w+coc+vBody.z+1.;
    vLocal = s*position.xy+vec2(span*(.5+.5*position.x),0.);
    gl_Position = show < .004 || min(a.z,b.z) < .04 ? vec4(2.,2.,2.,1.) : vec4(2.*(pb+mat2(dir,vec2(-dir.y,dir.x))*vLocal)/uRes,0.,1.);
}
