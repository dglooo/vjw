// НАТЯЖЕНИЕ · a cord near the lens is a bunch of fibres: three strands laid together, a wound where they part, fluff all along.
precision highp float;
precision highp int;
precision highp sampler2D;
uniform sampler2D uPos, uVel, uRow;
uniform vec4 uWarm[MANY], uTear[MANY];
uniform vec4 uWound[6]; // where, how wide, how many fibres have gone
uniform int uFrom;
uniform float uShutter;
in vec3 position;
out vec3 vSide, vGlow, vWhere;
out vec4 vLight;
int lo = 0, hi = N-1;
vec3 node(int i, int row) { return texelFetch(uPos,ivec2(clamp(i,lo,hi),row),0).xyz; }
vec2 round_(float a) { return vec2(cos(a),sin(a)); }
// `rag`: a long wound is ragged, every fibre burns in a place of its own.
void main() {
    int id = gl_InstanceID%EACH, cord = gl_InstanceID/EACH, row = uFrom+cord, body = EACH*2/5, brush = EACH*3/4;
    vec4 a = texelFetch(uRow,ivec2(1,row),0), b = texelFetch(uRow,ivec2(2,row),0), h = dice(float(id)*1.17+float(cord)*71.+2.), g = dice(float(id)*2.31+float(cord)*13.+5.);
    float q = position.x, s = q, lift = 0., curl = 0., r = b.z*.5, hurt = uWound[cord].x, broad = uWound[cord].y, rag = step(.4,broad), thin = 1., way = h.y < .5 ? -1. : 1., taper = 1., past = 0.;
    bool torn = a.z < uTear[int(b.x)].y;
    float cut = floor(hurt*float(N-1)), stop = way > 0. ? cut/float(N-1) : (cut+1.)/float(N-1);
    if (torn) { if (way > 0.) hi = int(cut); else lo = int(cut)+1; }
    if (id < body) {
        if (torn || h.x < uWound[cord].z) { // these have gone
            float end = hurt-way*broad*(.05+.6*h.z*h.z);
            s = mix(way > 0. ? 0. : 1.,end,q);
            float tail = smoothstep(.0,1.,1.-abs(end-s)/(.35*broad));
            lift = tail*tail*r*(1.5+7.*g.x);
            curl = tail*r*3.;
            taper = 1.-.7*smoothstep(.93,1.,q);
        }
    } else if (id < brush) { // short ends that stand away from the wound
        float span = (.08+.55*h.w*h.w)*min(broad,.36)*(torn ? .55 : 1.);
        s = (torn ? stop-way*abs(g.x+g.y-1.)*broad*.45 : hurt+broad*(g.x+g.y-1.)*.75)+way*q*span;
        lift = pow(q,1.25)*span*a.x*(.3+.9*g.z);
        curl = q*span*a.x*.1;
        taper = 1.-.8*q;
        thin = .8;
    } else { // fluff
        float span = (.012+.05*h.w*h.w)/a.x;
        s = g.x+way*q*span;
        lift = q*span*a.x*(.3+.9*g.z);
        curl = q*span*a.x*.35;
        taper = 1.-.8*q;
        thin = .55;
    }
    if (torn) past = max(0.,(s-stop)*way)*a.x*way; // the brush stands out over the end
    s = torn ? (way > 0. ? clamp(s,0.,stop) : clamp(s,stop,1.)) : clamp(s,0.,1.);
    float x = s*float(N-1), f;
    int i = int(min(x,float(N-2)));
    f = x-float(i);
    vec3 p0 = node(i-1,row), p1 = node(i,row), p2 = node(i+1,row), p3 = node(i+2,row);
    vec3 p = .5*(2.*p1+f*(p2-p0+f*(2.*p0-5.*p1+4.*p2-p3+f*(3.*p1-p0-3.*p2+p3)))), t = normalize(mix(p2-p0,p3-p1,f)+1e-6);
    p += t*past;
    vec3 n1 = normalize(cross(t,vec3(.21,.93,.3))), n2 = cross(t,n1);
    float turn_ = s*a.x*.62/b.z, loose = exp(-pow((s-hurt)/(.45*broad),2.));
    vec2 strand = round_(float(id%3)*2.094+turn_)*.52, inside = round_(6.283*h.z+turn_*1.35)*.5*sqrt(g.y), off = (strand+inside)*r*(1.+loose*(2.2+rag*3.*g.x)*h.w);
    vec2 away = round_(6.283*g.w+q*(3.-2.2*rag)*(h.z-.5));
    vec3 side = n1*off.x+n2*off.y;
    p += side+(n1*away.x+n2*away.y)*lift+(n1*sin(q*5.+g.x*6.)+n2*cos(q*4.+g.y*6.))*curl*.22;
    vec3 along = normalize(t+(n1*-off.y+n2*off.x)*.62/b.z+(n1*away.x+n2*away.y)*(lift > 0. ? .8*q : 0.)*(way));
    vec3 at = seen(p), dir = along*uLook, go = mix(texelFetch(uVel,ivec2(clamp(i,lo,hi),row),0),texelFetch(uVel,ivec2(clamp(i+1,lo,hi),row),0),f).xyz*uLook;
    float z = max(at.z,.06);
    // The ribbon runs along the fibre as it is drawn, so the next step tells its direction.
    vec2 px = .5*uRes/uTan/z, d = (dir.xy-at.xy/z*dir.z)*px, n = vec2(-d.y,d.x)/max(length(d),1e-4);
    float wide = .0023*thin*taper*(.7+.6*h.w)*px.y, soft = .35*blur(z), run = min(abs(dot((go.xy-at.xy/z*go.z)*px,n))*uShutter,.006*uRes.y), all = sqrt(wide*wide+soft*soft+run*run), w = .5*all+.8;
    vec2 lit = fibre(along,normalize(uEyeAt-p));
    float deep = mix(.3,1.,smoothstep(-.8,.7,dot(normalize(side+(n1*away.x+n2*away.y)*(lift+1e-4)),KEY)));
    vec4 warm = uWarm[int(b.x)];
    float e = (s-hurt-rag*(g.y-.5)*broad*.55)/(broad*mix(.16+.5*h.z,.07+.3*h.z*h.z,rag)), heat = min(warm.x,1.4)*(1.+.25*rag)*exp(-e*e)*(.15+1.1*g.z*g.z);
    vGlow = HOT*heat*(2.1+4.2*heat*heat);
    float near = smoothstep(.12,.5,at.z)*smoothstep(0.,.1,s)*smoothstep(1.,.9,s);
    vLight = vec4(WHITE*(.4+.75*g.w)*deep*(.35+1.15*lit.x*lit.x+1.3*lit.y),wide/(2.*w)*near);
    vSide = vec3(position.y,clamp((soft+run)/(all+1.),0.,1.),0.);
    vWhere = vec3(0.,at.z,0.);
    gl_Position = vec4((at.xy*px+n*position.y*w*step(.001,vLight.a))*2./uRes,0.,1.);
}
