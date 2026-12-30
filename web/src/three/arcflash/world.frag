// РАЗРЯД · two scarred spheres in the dark. The bolt is the lamp; before it there is one cold strip of light.
precision highp float;
precision highp int;
uniform sampler2D uStuff, uSlope, uHaze;
uniform vec2 uRes, uSpin;
uniform vec4 uScarA[3], uScarB[3]; // where it struck, how hot it still is; far away = never
uniform float uCorona, uGlare;
uniform vec3 uHitA, uHitB;
out vec4 frag;

const float PI = 3.14159;
float ggx(float nh, float a) { float a2 = a*a, x = nh*nh*(a2-1.)+1.; return a2/(PI*x*x); }
vec3 turned(vec3 n, float a) { float c = cos(a), s = sin(a); n.yz = mat2(c,s,-s,c)*n.yz; n.xy = mat2(.921,.389,-.389,.921)*n.xy; return n; }
vec3 back(vec3 n, float a) { n.xy = mat2(.921,-.389,.389,.921)*n.xy; float c = cos(a), s = sin(a); n.yz = mat2(c,-s,s,c)*n.yz; return n; }

/** What metal sees in the dark: a cold strip behind and above, a wide soft window behind the lens, a weak floor. */
vec3 room(vec3 r, float rough) {
    vec3 k = normalize(uKey.xyz), t = normalize(cross(k,vec3(1.,0.,0.))), b = cross(k,t);
    float a = atan(dot(r,t),dot(r,k)), l = dot(r,b), w = .1+.75*rough;
    float strip = exp(-a*a/(w*w))*smoothstep(1.,.35,abs(l))/(.35+2.*w), deep = (r.y+.72)/(.22+.5*rough), low = exp(-deep*deep);
    float window = exp((dot(r,normalize(uLook*vec3(-.15,.62,-.7)))-1.)/(.035+.5*rough*rough))/(.3+2.5*rough);
    return uKey.w*(vec3(.74,.84,1.)*strip*3.+vec3(1.,.93,.86)*(window*1.5+.11)+vec3(.55,.45,.6)*low*.3);
}
vec3 skin(vec3 p, vec3 v, vec4 S, bool copper, float footprint) {
    vec3 n0 = normalize(p-S.xyz);
    float spin = copper ? uSpin.x : uSpin.y;
    vec3 b = turned(n0,spin), w = pow(abs(b),vec3(5.));
    w /= w.x+w.y+w.z;
    float lod = max(0.,log2(footprint*1024.*.62)), fine = lod+2.;
    vec2 ux = b.yz*.62+.31, uy = b.zx*.62+.67, uz = b.xy*.62+.13;
    vec4 m = w.x*textureLod(uStuff,ux,lod)+w.y*textureLod(uStuff,uy,lod)+w.z*textureLod(uStuff,uz,lod);
    vec4 s = w.x*textureLod(uStuff,ux*3.9,fine)+w.y*textureLod(uStuff,uy*3.9,fine)+w.z*textureLod(uStuff,uz*3.9,fine);
    vec4 gx = textureLod(uSlope,ux,lod), gy = textureLod(uSlope,uy,lod), gz = textureLod(uSlope,uz,lod);
    vec4 hx = textureLod(uSlope,ux*3.9,fine), hy = textureLod(uSlope,uy*3.9,fine), hz = textureLod(uSlope,uz*3.9,fine);
    vec3 dent = w.x*vec3(0.,gx.xy)+w.y*vec3(gy.y,0.,gy.x)+w.z*vec3(gz.xy,0.), score = w.x*vec3(0.,gx.zw)+w.y*vec3(gy.w,0.,gy.z)+w.z*vec3(gz.zw,0.);
    dent += .45*(w.x*vec3(0.,hx.xy)+w.y*vec3(hy.y,0.,hy.x)+w.z*vec3(hz.xy,0.));
    score += .6*(w.x*vec3(0.,hx.zw)+w.y*vec3(hy.w,0.,hy.z)+w.z*vec3(hz.zw,0.));
    // Weld seams: raised, lumpy beads around the ball.
    float weld = 0.;
    vec3 lift = vec3(0.);
    for (int i=0; i<4; i++) {
        vec4 c = i == 0 ? vec4(.36,.88,.31,.12) : i == 1 ? vec4(.83,-.31,.46,.42) : i == 2 ? vec4(-.2,.52,.83,-.34) : vec4(.55,.32,-.77,-.05);
        if (copper) c = vec4(-c.y,c.x,c.z,c.w*.8);
        float d = dot(b,c.xyz)-c.w+.03*(m.z-.5)+.012*(s.x-.5), wide = .009+.012*s.w, on = exp(-d*d/(wide*wide))*smoothstep(.38,.55,m.w+.25*float(i&1));
        lift += c.xyz*d/(wide*wide)*on*.011*(.6+1.3*s.x);
        weld = max(weld,on);
    }
    vec3 bump = dent*(copper ? .24 : .26)*(1.+4.*smoothstep(copper ? .67 : .65,.7,m.z+.34*(s.z-.5)))+score*(copper ? .42 : .4);
    vec3 n = normalize(n0-back(bump-dot(bump,b)*b,spin)+back(lift-dot(lift,b)*b,spin));
    // Copper under black oxide; black steel with bare, rusty wounds.
    float patch_ = m.z+.34*(s.z-.5)+.05*weld, bare = smoothstep(copper ? .69 : .665,copper ? .705 : .685,patch_)*(.4+.6*smoothstep(.78,.72,patch_)), dirt = smoothstep(.4,.75,m.w+.3*(s.w-.5)), cut_ = clamp(m.y+.6*s.y,0.,1.);
    vec3 tone = copper ? mix(vec3(.95,.36,.15),vec3(.16,.05,.03),.2+.7*dirt) : mix(vec3(.3,.31,.35),vec3(.5,.19,.07)*(.08+1.7*s.x*s.x),bare*.9);
    float lump = copper ? bare : 0.; // burnt, melted copper
    tone = mix(tone,vec3(.035,.028,.03),lump*.92);
    tone = mix(tone,copper ? vec3(1.,.66,.46) : vec3(.62,.64,.7),cut_*.5)*(.72+.56*s.x);
    float rough = copper ? .26+.24*dirt : .2+.3*bare+.1*dirt;
    rough = clamp(rough+.2*(s.w-.5),.12,.8);
    tone = mix(tone,vec3(.06,.055,.06),weld*.55);
    rough = mix(rough,.36,max(weld,lump));
    // Scars: a burnt hole with a rim, hot for a long time.
    float fire = 0., burnt = 0.;
    for (int i=0; i<3; i++) {
        vec4 c = copper ? uScarA[i] : uScarB[i];
        float d = length(n0-c.xyz)+.09*(s.w-.5)+.07*(m.z-.5);
        burnt = max(burnt,smoothstep(.24,.05,d));
        fire = max(fire,c.w*(smoothstep(.11,.015,d)+.5*smoothstep(.2,.05,d)*smoothstep(.5,.62,s.z+.1*m.y)));
    }
    tone *= 1.-.8*burnt;
    rough = mix(rough,.6,burnt);
    float nv = max(.04,dot(n,v)), a = rough*rough;
    vec3 r = reflect(-v,n), F = tone+(1.-tone)*pow(1.-nv,5.)*(1.-rough)*.8, c = room(r,rough)*F*(1.-.6*burnt);
    float edge = 1.-max(0.,dot(n0,v)), rim = .8*edge*edge*edge*edge*(1.-.7*dirt); // the limb mirrors the lit air behind it
    // The bolt: a long lamp mirrored in the metal.
    for (int i=0; i<8; i++) {
        vec3 l0 = uLamp[2*i].xyz-p, ld = uLamp[2*i+1].xyz-uLamp[2*i].xyz;
        float dd = max(dot(ld,ld),1e-5), rl = dot(r,ld), t = clamp((dot(r,l0)*rl-dot(l0,ld))/max(dd-rl*rl,1e-5),0.,1.);
        vec3 L = l0+ld*t;
        float d2 = dot(L,L)+.004;
        L /= sqrt(d2);
        float nl = max(0.,dot(n,L)), wide = clamp(a+.05/sqrt(d2),0.,1.), power = uLamp[2*i].w*uBolt/(d2+.05);
        vec3 h = normalize(L+v), M = nearest(p,i)-p;
        float m2 = dot(M,M)+.01;
        c += mix(vec3(1.),VIOLET,.45)*(F*power*nl*min(ggx(max(0.,dot(n,h)),wide)*.9,12.)+tone*uLamp[2*i].w*uBolt*(copper ? 1.5 : .75)*max(0.,dot(n,M)/sqrt(m2)+.2)/(m2+.2)+uLamp[2*i].w*uBolt*rim*max(0.,dot(n0,M)/sqrt(m2)+.35)/(m2+.12));
    }
    // The foot of the channel lights the metal around it, warm.
    vec3 H = (copper ? uHitA : uHitB)-p;
    float h2 = dot(H,H)+.01;
    c += tone*(copper ? vec3(1.,.62,.36) : VIOLET)*uBolt*uGlare*.5*max(0.,dot(n,H)/sqrt(h2)+.35)/(h2+.05);
    c += ember(fire*(.75+.5*s.w));
    float pole = max(0.,(copper ? 1. : -1.)*n0.x);
    return c+VIOLET*uCorona*(.012*pow(pole,14.)+.9*pow(pole,60.)*cut_);
}
void ball(inout vec3 c, vec3 rd, vec4 S, bool copper, float pixel) {
    vec3 o = uEyeAt-S.xyz;
    float b = -dot(o,rd), near = length(o+rd*b), t = b-sqrt(max(S.w*S.w-near*near,0.)), soft = blur(max(t,.05));
    if (b < 0.) return;
    float cover = smoothstep(-1.,1.,(S.w-near)/(b*pixel)/(1.+soft));
    if (cover <= 0.) return;
    vec3 p = uEyeAt+rd*max(t,.02), n = normalize(p-S.xyz);
    c = mix(c,skin(S.xyz+n*S.w,-rd,S,copper,(max(t,.02)*pixel*(1.+soft))/(S.w*max(.25,-dot(rd,n)))),cover);
}
void main() {
    vec2 st = gl_FragCoord.xy/uRes;
    vec3 rd = normalize(uLook*vec3((st*2.-1.)*uTan,1.)), c = vec3(0.);
    float pixel = 2.*uTan.y/uRes.y;
    bool first = length(uEyeAt-uA.xyz)-uA.w < length(uEyeAt-uB.xyz)-uB.w;
    if (first) { ball(c,rd,uB,false,pixel); ball(c,rd,uA,true,pixel); }
    else { ball(c,rd,uA,true,pixel); ball(c,rd,uB,false,pixel); }
    c += texture(uHaze,st).rgb;
    frag = vec4(any(isnan(c)) || any(isinf(c)) ? vec3(0.) : c,1.);
}
