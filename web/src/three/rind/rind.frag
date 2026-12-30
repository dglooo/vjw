// КОРА · wet black bark under a low cold light, and what burns far below it.
precision highp float;
precision highp int;
uniform sampler2D uNear, uMotes;
uniform vec4 uRim; // direction and strength of the cold light
uniform float uGlow, uWet, uSmoke, uSink, uSky, uHair, uDrift;
uniform vec2 uDusk; // the red that stands behind the horizon in the open state, and where the horizon is
out vec4 frag; // red, cold, light × nearness, nearness

float ggx(vec3 n, vec3 v, vec3 l, float a) {
    vec3 h = normalize(l+v);
    float nh = max(0.,dot(n,h)), nl = max(0.,dot(n,l)), nv = max(.05,dot(n,v)), lh = max(.05,dot(l,h));
    a *= a;
    float x = nh*nh*(a*a-1.)+1.;
    return nl*(a*a)/(3.1416*x*x)*(.04+.96*pow(1.-lh,5.))/(4.*max(.06,lh*lh))*(.3+.7*nv);
}
RESIN
vec4 field(vec2 q) { return textureLod(uField,toMap(q),0.); }
void main() {
    vec2 st = gl_FragCoord.xy/uRes;
    vec3 rd = ray(st*2.-1.), v = -rd;
    float dice = fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))), px = 2.*uTan.y/uRes.y;
    ivec2 size = textureSize(uNear,0), c0 = clamp(ivec2(floor(st*vec2(size)-.5)),ivec2(0),size-1), c1 = min(c0+1,size-1);
    float t = max(.02,min(min(texelFetch(uNear,c0,0).r,texelFetch(uNear,c1,0).r),min(texelFetch(uNear,ivec2(c0.x,c1.y),0).r,texelFetch(uNear,ivec2(c1.x,c0.y),0).r)));
    float s = 1., haze = 0., go = 0.;
    for (int i=0; i<8 && scene(uEyeAt+rd*t)<0.; i++) t *= .8;
    vec3 p = uEyeAt+rd*t;
    for (int i=0; i<100; i++) {
        s = scene(p);
        if (s<px*t*.7 || t>uFar) break;
        go = .95*max(s,px*t);
        float deep = -over(p);
        if (deep<SILL && deep>-uHigh) go = min(go,max(.22,.03*t)); // the same plates as in near.frag
        // Lit vapour stands in the cracks and fills the hollow.
        haze += go*(deep < SILL ? .05*exp(-max(0.,DEEP-deep)/.3)*step(-.2,deep) : uSmoke*(.1+.75*smoothstep(2.,18.,deep-uSink)));
        t += go;
        p = uEyeAt+rd*t;
    }
    // A steep wall is nearer than it says. Step back out of it.
    if (s<0.) for (int i=0; i<6; i++) {
        go *= .5;
        t += s<0. ? -go : go;
        p = uEyeAt+rd*t;
        s = scene(p);
    }
    float red = uGlow*haze, cold = 0., ball = 1e9;
    if (uResin.w>0.) {
        float x = max(.02,dot(uResin.xyz-uEyeAt,rd)-uResin.w*4.);
        for (int i=0; i<40 && x<t; i++) {
            float q = bead(uEyeAt+rd*x);
            if (q<.0006) { ball = x; break; }
            x += q;
        }
    }
    if (ball<t) {
        t = ball;
        vec2 c = resin(uEyeAt+rd*t,rd,uLook);
        red = c.x;
        cold = c.y;
    } else if (t<uFar) {
        float leaf = inside;
        vec2 e = vec2(1.,-1.)*max(.0012,px*t);
        vec3 n = normalize(e.xyy*scene(p+e.xyy)+e.yyx*scene(p+e.yyx)+e.yxy*scene(p+e.yxy)+e.xxx*scene(p+e.xxx));
        bool under = over(p) < -SILL;
        // Fibre runs along the trunk on the leaves and across the depth on their broken edges.
        float flat_ = smoothstep(.35,.75,abs(n.y)), lod = max(0.,log2(px*t*1024.*.4));
        vec2 at = under ? vec2(atan(p.z,p.x)*.8,length(p.xz)*.3) : p.xz*.27, cut = vec2(p.y*1.7,(p.x+p.z)*.23);
        vec4 a = textureLod(uSlope,at,lod), b = textureLod(uSlope,at*3.7+.3,lod+1.9), c = textureLod(uSlope,cut,lod+2.6);
        vec4 m = textureLod(uStuff,at,lod), fine = textureLod(uStuff,at*3.7+.3,lod+1.9);
        vec2 g = (a.xy*.5+a.zw*.55+b.xy*.35+b.zw*.3)*flat_;
        vec3 along = normalize(cross(n,vec3(0.,1.,0.))+1e-4);
        n = normalize(n-vec3(g.x,0.,g.y)*.55-(1.-flat_)*(vec3(0.,1.,0.)*c.x*.8+along*c.y*.3));
        float nv = max(.03,dot(n,v)), wet = uWet*smoothstep(.3,.62,m.w+.25*(fine.x-.4)), blunt = .3*smoothstep(.2,2.6,lod); // far away the gloss is spread over many fibres
        float hollows = .35+.65*smoothstep(.1,.55,m.x*.6+m.y*.7);
        if (!under) {
            vec4 f = field(p.xz);
            float o = .14, y = over(p)-f.y;
            vec2 down = vec2(field(p.xz+vec2(o,0.)).x-field(p.xz-vec2(o,0.)).x,field(p.xz+vec2(0.,o)).x-field(p.xz-vec2(0.,o)).x);
            down = clamp(down,-2.,2.);
            vec3 l = uRim.xyz, deep = normalize(vec3(-down.x,-1.1,-down.y));
            float ao = clamp(.35+scene(p+n*.09)*4.+scene(p+n*.3)*1.4,0.,1.), sun = step(0.,dot(n,l));
            if (dot(n,l)>0.) for (float x=.03+.02*dice, i=0.; i<18. && x<2.6; i++) {
                float q = scene(p+n*.012+l*x);
                sun = min(sun,q*14./x);
                if (sun<.01) break;
                x += clamp(q*.9,.02,.35);
            }
            sun = clamp(sun,0.,1.);
            float off = p.x-seam(p.z), reach = exp(-max(0.,y+DEEP)/.36), thin = exp(-max(0.,leaf)/.05);
            reach *= 1.-.8*min(1.,uHoleA)*exp(-2.5*max(0.,abs(off)-uHoleA*max(0.,1.-p.z*p.z/(LID*LID)))); // over the open hole it is far below
            float open = 1.;
            if (reach>.02) for (float x=.02+.02*dice, i=0.; i<9.; i++) {
                float q = scene(p+n*.015+deep*x);
                open = min(open,.12+q*7./x);
                x += clamp(q,.02,.16);
            }
            open = clamp(open,0.,1.);
            cold = uRim.w*sun*(.3*max(0.,dot(n,l))*hollows*(1.+2.5*smoothstep(.62,.75,fine.w)*m.y)+(1.2+4.*wet)*min(6.,ggx(n,v,l,mix(.52,.24,wet)+blunt))*hollows);
            cold += uRim.w*ao*(.025+.16*pow(1.-nv,4.)*(.4+wet))*(.5+.5*dot(n,vec3(l.x,.4,l.z)));
            // The fire is out of sight. It climbs the walls, slides on what is wet and shines through what is thin.
            red += uGlow*reach*open*(1.5*max(0.,dot(n,deep)*.75+.25)*hollows+(.6+2.*wet)*ggx(n,v,deep,.34));
            red += uGlow*exp(-max(0.,y+DEEP)/.62)*thin*.16*max(0.,.6-n.y);
            // What still gets out through the last seam licks the lips on both sides of it.
            vec4 torn = textureLod(uStuff,vec2(.3,p.z*.31),1.);
            float slit = abs(off+.05*(torn.z-.5))+.008;
            red += uHair*(.05+.8*smoothstep(.42,.62,torn.w))*exp(-slit*slit*3.)*(.00006/(slit*slit)*step(slit,.03)+.007/slit*max(0.,.25-sign(off)*n.x)*hollows*smoothstep(4.2,1.5,abs(p.z)));
        } else {
            float d = -p.y-SILL-uSink, heat = fire(d), thin = exp(-max(0.,leaf)/.22);
            red += uGlow*heat*(.8*max(0.,.2-n.y)*hollows+.5*thin*(.3+.9*m.x)+(.4+wet)*ggx(n,v,normalize(vec3(-p.x*.2,-1.,-p.z*.2)),.35));
            red += uGlow*.05*heat*hollows;
        }
        float far = exp(-max(0.,t-9.)*.06);
        cold = min(cold*far,1.6);
    } else {
        red += uDusk.x*exp(-11.*max(0.,rd.y-uDusk.y))*(.25+textureLod(uStuff,vec2(atan(rd.x,rd.z)*.35,rd.y*.5-uDrift),2.).w);
        cold = (uSky*exp(-2.2*max(0.,rd.y))+uRim.w*.003*exp(-9.*max(0.,rd.y)))*(1.+max(0.,dot(rd,uRim.xyz))*4.);
    }
    float inv = 1./(t*dot(rd,uLook[2]));
    frag = vec4(red,cold,(red+cold)*inv,inv);
    vec4 mote = texelFetch(uMotes,ivec2(gl_FragCoord.xy),0);
    if (mote.a>inv) {
        vec2 c = frag.xy*(1.-mote.z)+mote.xy;
        inv = mote.z>.5 ? mote.a : inv;
        frag = vec4(c,(c.x+c.y)*inv,inv);
    }
    if (any(isnan(frag)) || any(isinf(frag))) frag = vec4(0.,0.,0.,inv);
}
