// ДЕВЯТЬ ЛЕЗВИЙ · pitted black iron, bevels that still glow, worn gold and volcanic ash under one low amber light.
precision highp float;
precision highp sampler2DShadow;
uniform sampler2D uSkin;
uniform sampler2DShadow uShade;
uniform mat4 uSun;
uniform vec3 uEye, uKey;
uniform vec4 uLamp[3]; // place, power: the point in the middle, the tip that throws filings, the mechanism
uniform vec4 uShape;
uniform vec4 uGlint; // where the hat runs along the bevels, how bright; how hot they are; key
uniform float uClose; // the figure is one closed relief: its pits are dark
in vec3 vAt, vNormal, vTangent, vSkin;
in vec4 vData;
in float vHeat;
out vec4 frag;
const float PI = 3.14159;
float shade(vec3 at, vec3 n) {
    vec4 q = uSun*vec4(at+n*.03,1.);
    vec3 s = q.xyz*.5+.5;
    if (any(greaterThan(abs(q.xyz),vec3(.995)))) return 1.;
    float e = .8/2048., l = 0.;
    for (int i=0; i<4; i++) l += texture(uShade,vec3(s.xy+e*vec2(i%2 == 0 ? -1. : 1.,i < 2 ? -1. : 1.),s.z-.0006));
    return l*.25;
}
vec3 lit(vec3 n, vec3 v, vec3 l, vec3 body, vec3 f0, float rough) {
    vec3 h = normalize(l+v);
    float nl = max(dot(n,l),0.), nv = max(dot(n,v),.06), nh = max(dot(n,h),0.), a = rough*rough, k = (rough+1.)*(rough+1.)/8., d = nh*nh*(a*a-1.)+1.;
    vec3 f = f0+(1.-f0)*pow(1.-max(dot(v,h),0.),5.);
    return (body/PI*(1.-f)+a*a/(PI*d*d)*f/(4.*(nl*(1.-k)+k)*(nv*(1.-k)+k)))*nl;
}
void main() {
#ifdef ASH
    vec2 mouth = abs(vAt.xz-vec2(0.,-.23)); // the ground ends under the inner channel
    if (uShape.z > .01 && min(max(mouth.x-4.95,mouth.y-2.6),max(mouth.x-3.42,mouth.y-3.97)) < 0. && length(vAt.xz*vec2(.75,1.)) < 6.*uShape.z) discard;
#endif
    vec3 v = normalize(uEye-vAt), n = normalize(vNormal), t = normalize(vTangent), b = cross(n,t);
    int kind = int(vData.y+.5);
    vec2 uv = kind == 2 ? vec2(dot(vSkin.xz,t.xz)+.37*vData.x,vSkin.y < -.5 ? -1. : vAt.y) : vSkin.xz;
    vec4 broad = texture(uSkin,uv*.17+.11*vData.x), fine = texture(uSkin,uv*.53+.31);
    float far = length(uEye-vAt), ao = 1., rough, hot = 0.;
    vec3 body, f0, glow = vec3(0.);
    vec2 slope = broad.xy*.0065+fine.xy*.004;
#ifdef ASH
    vec4 grain = texture(uSkin,uv*1.35+.77);
    slope = broad.xy*.011+fine.xy*.0062+grain.xy*.0028;
    body = mix(vec3(.105,.082,.066),vec3(.21,.165,.13),smoothstep(.25,.85,fine.z))*(.55+.75*broad.w);
    f0 = vec3(.03);
    rough = .92;
    float inside = smoothstep(3.7,3.2,length(vAt.xz*vec2(.77,1.)));
    ao = (.25+.75*smoothstep(0.,.55,vData.z))*mix(1.,.3+.4*smoothstep(0.,.5,vData.w),inside*uClose);
    float speck = smoothstep(.80,.9,texture(uSkin,uv*2.9).z+.12*broad.w); // filings that came down
    glow += vec3(1.,.36,.08)*speck*.5*exp(-1.1*max(0.,length(vAt.xz-uLamp[1].xz)-.4));
#else
    float rust = smoothstep(.44,.74,broad.w+.25*(fine.w-.5));
    body = mix(vec3(.085,.074,.068),vec3(.27,.115,.045),rust*.65)*(.4+1.1*fine.z);
    f0 = mix(vec3(.2,.17,.15),vec3(.16,.08,.04),rust);
    rough = mix(.5,.78,rust);
    float edge = vData.z;
    if (kind == 0) hot = (1.-smoothstep(.0,.05,edge+.05*(fine.w-.5)))*.5*smoothstep(.4,.6,fine.w)+.16*exp(-edge*9.);
    if (kind == 1) { // the cut: molten in places, cooler where it looks away from the lens
        float face = smoothstep(-1.05,.55,dot(normalize(vNormal.xz+1e-4),vec2(.75,.66)));
        hot = (.16+1.25*face*face)*(.45+1.15*smoothstep(.3,.75,fine.w*.6+broad.w*.4))*(.7+.5*edge);
        hot *= 1.+uGlint.y*3.*exp(-90.*pow(abs(fract(vData.w*.45-uGlint.x+.13*vData.x)-.5),2.));
        slope *= .6;
    }
    if (kind == 2) {
        float depth = -min(0.,vAt.y-uEye.y*0.-0.);
        hot = .2*exp(-edge*7.)*(.4+fine.w);
        slope = vec2(broad.x*.006,broad.y*.002)+fine.xy*.003;
#ifdef SHAFT
        ao = .75;
#else
        ao = mix(1.,.3+.7*smoothstep(-.05,.75,vAt.y),uClose);
#endif
    }
    if (kind == 3) { // worn gold on the labyrinth
        float worn = smoothstep(.46,.66,broad.w+.35*(fine.w-.5)+.1*sin(vSkin.x*.8+vSkin.z*.6));
        body = mix(body,vec3(.62,.32,.09),worn*.8);
        f0 = mix(f0,vec3(.95,.58,.2),worn);
        rough = mix(rough,.4,worn);
        glow += vec3(1.,.4,.08)*worn*(.05+.16*fine.z)*(edge*(1.-edge) > .001 ? 1. : 1.7);
    }
    if (kind == 4) { frag = vec4(vec3(1.,.72,.38)*(7.+5.*vHeat),1.); return; }
    // Iron remembers the fire: from dull red over orange to straw.
    float heat = hot*vHeat*uGlint.z;
    glow += heat*mix(vec3(1.,.2,.025),vec3(1.,.53,.15),smoothstep(.15,1.,heat))*1.9;
#endif
    n = normalize(n-t*slope.x-b*slope.y*(kind == 2 ? 1. : -1.));
    float sun = shade(vAt,normalize(vNormal));
    vec3 c = lit(n,v,uKey,body,f0,rough)*vec3(1.,.63,.34)*uGlint.w*sun;
    c += lit(n,v,normalize(vec3(.62,.5,.6)),body,f0,rough)*vec3(1.,.56,.32)*.42*ao; // a weak bounce from the lens side
    c += body*(.5+.5*n.y)*vec3(.13,.115,.12)*ao;
    for (int i=0; i<3; i++) {
        vec3 l = uLamp[i].xyz-vAt;
        float d = dot(l,l);
        c += (body+.25*f0)*vec3(1.,.42,.13)*uLamp[i].w*max(0.,dot(n,l)/sqrt(d)+.12)/(d+.14);
    }
    c += glow;
    float deep = smoothstep(-1.5,-14.,vAt.y)*uShape.z;
    c = mix(c,vec3(1.,.33,.06)*(.12+.8*deep),deep*.75);
    c *= mix(1.,.25,smoothstep(9.,20.,length(vAt.xz)));
    frag = vec4(max(c,0.),far);
}
