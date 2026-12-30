// АТЛЕТИКА ЗВУКА · DJ Разряд · raw steel under black scale: worn bright along the edges, wet, and burnt where it was struck.
precision highp float;
precision highp int;
uniform sampler2D uStuff, uSlope, uNoise;
uniform vec4 uScar[SCARS]; // on the print (x, y, z in metres, the lower word 9 m down), how hot it still is
uniform float uWet, uBass;
#ifdef BLUE
uniform float uClock;
#endif
in vec3 vAt, vPrint, vFlat;
flat in mat3 vTurn;
flat in int vRow;
in float vWire;
out vec4 frag;
const float PI = 3.14159;
float ggx(float nh, float a) { float a2 = a*a, x = nh*nh*(a2-1.)+1.; return a2/(PI*x*x); }
vec4 vn(vec2 p) { vec2 f = fract(p); return textureLod(uNoise,(floor(p)+f*f*(3.-2.*f)+.5)/256.,0.); }
/** What steel sees in the dark: a cold strip behind and above, a tall soft window to the left of the lens, a weak floor. */
vec3 room(vec3 r, float rough) {
    vec3 k = normalize(uKey.xyz), t = normalize(cross(k,vec3(1.,0.,0.))), b = cross(k,t);
    float a = atan(dot(r,t),dot(r,k)), l = dot(r,b), w = .09+.7*rough, strip = exp(-a*a/(w*w))*smoothstep(1.1,.3,abs(l))/(.35+2.*w);
    vec3 side = normalize(uLook*vec3(-.5,.42,-.76));
    float window = exp((dot(r,side)-1.)/(.06+.75*rough*rough))/(.35+2.5*rough), low = exp(-pow((r.y+.75)/(.25+.5*rough),2.));
    return uKey.w*(vec3(.72,.84,1.)*strip*2.6+vec3(.86,.93,1.)*(window*1.4+.1+.06*r.y)+vec3(.5,.55,.65)*low*.16);
}
void main() {
    int word = vRow > 1 ? 1 : 0;
    vec3 v = eyed()-vAt, f = normalize(vFlat), q = vPrint+vec3(0.,float(word)*3.7,float(vRow)*.31);
    float dist = length(v);
    v /= dist;
    vec3 w = pow(abs(f),vec3(6.));
    w /= w.x+w.y+w.z;
    float foot = dist*2.*uTan.y/uRes.y, lod = max(0.,log2(foot*1024.*.95)), fine = lod+2.;
    vec2 ux = q.zy*.95+.31, uy = q.xz*.95+.67, uz = q.xy*.95+.13;
    vec4 m = w.x*textureLod(uStuff,ux,lod)+w.y*textureLod(uStuff,uy,lod)+w.z*textureLod(uStuff,uz,lod);
    vec4 s = w.x*textureLod(uStuff,ux*3.9,fine)+w.y*textureLod(uStuff,uy*3.9,fine)+w.z*textureLod(uStuff,uz*3.9,fine);
    vec4 gx = textureLod(uSlope,ux,lod), gy = textureLod(uSlope,uy,lod), gz = textureLod(uSlope,uz,lod);
    vec4 hz = textureLod(uSlope,uz*3.9,fine), hx = textureLod(uSlope,ux*3.9,fine);
    vec3 dent = w.x*vec3(0.,gx.yx)+w.y*vec3(gy.x,0.,gy.y)+w.z*vec3(gz.xy,0.)+.4*(w.z*vec3(hz.xy,0.)+w.x*vec3(0.,hx.yx));
    vec3 score = w.x*vec3(0.,gx.wz)+w.y*vec3(gy.z,0.,gy.w)+w.z*vec3(gz.zw,0.)+.6*w.z*vec3(hz.zw,0.);
    // Black scale that has flaked off in patches; bare bright steel on the edges.
    float in_ = -outline(vRow,vPrint.xy), face = w.z, bevel = 1.-max(w.z,max(w.x,w.y));
    float torn = m.z+.3*(s.z-.5), bare = smoothstep(.56,.6,torn), rag = .5*m.w+.5*s.w;
    float edge = max(smoothstep(.05,.3,bevel),smoothstep(.022*rag+.012*step(.62,s.x),.002,in_)*face)*smoothstep(.22,.5,rag+.35*bevel);
    edge = max(edge,.7*clamp(m.y+.5*s.y,0.,1.));
    vec4 run = vn(vec2(q.x*31.+q.z*17.,q.y*2.3)), pool = vn(q.xy*5.3+q.z);
    float wet = uWet*smoothstep(.42,.7,.55*pool.r+.55*run.g*run.g+.25*(m.x-.5));
    vec3 bump = dent*.2*(1.-.75*wet)+score*.35*(1.-wet)+vec3(.05*(run.b-.5),0.,0.)*wet;
    vec3 n = normalize(vTurn*normalize(f-(bump-dot(bump,f)*f)));
    vec3 tone = mix(vec3(.062,.068,.08),vec3(.2,.215,.24),bare*(.55+.6*s.x));
    tone = mix(tone,vec3(.56,.6,.66),edge)*(.75+.5*s.x);
    float rough = mix(mix(.46,.33,bare),.24,edge)+.16*(s.w-.5);
    tone *= 1.-.35*wet*(1.-edge);
    rough = clamp(mix(rough,.1,wet),.07,.8);
#ifdef BLUE
    {
        // The print of DJ Тесла: silver, brushed along the word and pitted; the lower word is black behind its bars.
        vec2 b = vPrint.xy/UNIT;
        float brush = .55*vn(vec2(b.x*.03,b.y*.42)).r+.45*mix(.5,vn(vec2(b.x*.05,b.y*1.3)).g,smoothstep(.006,.003,foot)), pit = smoothstep(.66,.78,.55*m.w+.45*s.z);
        tone = word > 0 ? vec3(.03,.028,.03)+.2*edge : mix(vec3(.62,.64,.68)*(.35+1.2*brush)*(1.-.8*pit),vec3(.9,.93,.97),.8*edge);
        rough = word > 0 ? .28 : .2+.3*brush;
    }
#endif
    // Where it struck: a burnt hole, hot for a while.
    float fire = 0., burnt = 0.;
    vec3 on = vPrint-vec3(0.,9.*float(word),0.);
    for (int i=0; i<SCARS; i++) {
        float d = length(on-uScar[i].xyz)+.035*(s.w-.5)+.03*(m.z-.5);
        fire = max(fire,uScar[i].w*(smoothstep(.05,.004,d)+.4*smoothstep(.12,.02,d)*smoothstep(.48,.62,s.z)));
        burnt = max(burnt,step(.001,uScar[i].w)*smoothstep(.1,.02,d));
    }
    tone *= 1.-.6*burnt;
    float nv = max(.04,dot(n,v)), a = rough*rough, deep = 1.-.55*smoothstep(.3,.8,1.-face)*smoothstep(.0,.6,1.-abs(vPrint.z)/(.5*DEEP));
    vec3 r = reflect(-v,n), F = tone+(1.-tone)*pow(1.-nv,5.)*(1.-rough)*.7, c = room(r,rough)*F*deep, hit = vec3(0.);
    float full = 0.;
    for (int i=0; i<8; i++) {
        float power = uLamp[2*i].w;
        if (power < .002) continue;
        vec3 l0 = uLamp[2*i].xyz-vAt, ld = uLamp[2*i+1].xyz-uLamp[2*i].xyz, M = nearest(vAt,i);
        float dd = max(dot(ld,ld),1e-5), rl = dot(r,ld), t = clamp((dot(r,l0)*rl-dot(l0,ld))/max(dd-rl*rl,1e-5),0.,1.);
        float free = lit(vAt+vTurn*f*.012,M,.012);
        vec3 L = l0+ld*t;
        float d2 = dot(L,L)+.003;
        L /= sqrt(d2);
        vec3 h = normalize(L+v), N = M-vAt;
        float n2 = dot(N,N)+.012, nl = max(0.,dot(n,L)), wide = clamp(a+.03/sqrt(d2),0.,1.), near = 1.15*max(0.,dot(n,N)/sqrt(n2))/(n2+.16);
#ifdef BLUE
        vec3 hue = mix(uHue[i],vec3(1.),.45); // silver stays silver
#else
        vec3 hue = uHue[i];
#endif
        hit += hue*power*free*(F*nl/(d2+.05)*min(ggx(max(0.,dot(n,h)),wide),14.)+(tone+.03)*near);
        full += power*free*near;
    }
#ifdef BLUE
    {
        float front = step(0.,vFlat.z), rib = vPrint.y/UNIT/10.4, d = abs(fract(rib)-.5), wide = smoothstep(2.,4.2,10.4*UNIT/foot);
        if (word > 0) {
            // The sign: hot bars, dark between them, brighter where the heat wanders.
            float hot = mix(.32,exp(-36.*d*d),wide), core = mix(.105,exp(-254.*d*d),wide), roam = .5+.5*cos(vPrint.x*7.-uBass*2.+3.*run.g);
            c += uGlow.x*front*face*(vec3(.13,.0005,.0015)+vec3(1.6,.014,.011)*hot+core*(.45+.9*roam)*vec3(1.2,.3,.16));
            c += uGlow.x*vec3(.55,.003,.004)*(bevel+.12*(1.-face));
        } else {
            // The charge sits on the rim, and the sign shines up from below.
            float along = .45+.75*vn(vec2(q.x*5.+uClock*1.7,q.y*4.-uClock)).r;
            c += uGlow.y*along*vec3(.035,.24,1.3)*(exp(-max(in_,0.)*62.)*face+.7*bevel);
            c += uGlow.x*vec3(1.,.02,.02)*(tone+.03)*.3*max(0.,-n.y*.8+.12)*exp(-1.1*max(0.,vAt.y-.8));
        }
        hit /= 1.+.62*full;
    }
#endif
    c += hit/(1.+.12*full); // white belongs to the current: right beside it the steel still shows its scale, its edges and its colour
    if (vWire > .001) c *= .3; // the cables
    c += ember(fire*(.7+.6*s.w));
    frag = vec4(any(isnan(c)) ? vec3(0.) : c,dist);
}
