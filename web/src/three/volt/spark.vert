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
const float G = 6.2, DRAG = 1.5;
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
    float turn = 6.28319*q.x, open_ = 1.45*sqrt(q.y), born = r.y < .5 ? .03*r.z : .55*r.z*r.z;
    vec3 v = (up*cos(open_)+(e*cos(turn)+f*sin(turn))*sin(open_))*(.35+3.6*q.z*q.z*q.z)+vec3(0.,.7,0.);
    float age = at.w-born, life = .35+1.5*r.w*r.w, t = max(age,0.), show = step(0.,age)*smoothstep(life,life*.55,age)*step(r.x,n.w);
    vec3 p = fly(at.xyz,v,t,.42*q.w), o = fly(at.xyz,v,max(t-.03,0.),.42*q.w);
    float heat = 1.35*exp(-t*(.7+1.5*r.z));
    vec3 a = seen(p*vec3(1.,uFlip,1.)), b = seen(o*vec3(1.,uFlip,1.));
    float px = uRes.y*.5/(uTan.y*max(a.z,.03)), coc = min(blur(a.z),.008*uRes.y), big = pow(q.w,10.), w = max((.0006+.002*big)*px,.42);
    vec2 pa = onto(a)*uRes*.5, pb = onto(b)*uRes*.5, d = pa-pb;
    float span = min(length(d),uRes.y*.22);
    vec2 dir = span > .001 ? normalize(d) : vec2(1.,0.);
#ifdef ROOM
    show *= smoothstep(-.06,.0,textureLod(uDeep,pa/uRes+.5,0.).a-length(a));
#endif
    show *= smoothstep(.06,.5,min(a.z,b.z))*clamp(w*(span+2.*w)/((w+coc)*(span+2.*(w+coc))),0.,1.);
    vec3 fire = ember(heat);
#ifdef BLUE
    if (fract(q.y*7.) > .3) fire = heat*heat*mix(vec3(.05,.34,1.9),vec3(2.3,2.5,2.9),smoothstep(.75,1.25,heat))*(1.+heat); // most of the spray is blue, some of it red
#endif
    vTint = vec4(mix(vec3(dot(fire,vec3(.4))),fire,.78)*(.7+2.*q.x*q.x)*show,0.);
    vBody = vec3(span,w+coc,.7+.6*coc);
    float s = w+coc+vBody.z+1.;
    vLocal = s*position.xy+vec2(span*(.5+.5*position.x),0.);
    gl_Position = show < .004 || min(a.z,b.z) < .04 ? vec4(2.,2.,2.,1.) : vec4(2.*(pb+mat2(dir,vec2(-dir.y,dir.x))*vLocal)/uRes,0.,1.);
}
