// ДЕВЯТЬ ЛЕЗВИЙ · pitted black iron, bevels that still glow, worn gold and volcanic ash under one low amber light.
precision highp float;
precision highp sampler2DShadow;
uniform sampler2D uSkin, uDust;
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
    vec2 mouth = abs(vAt.xz-vec2(0.,-.16)); // the ground ends under the inner channel
    if (uShape.z > .01 && min(max(mouth.x-4.75,mouth.y-2.1),max(mouth.x-3.4,mouth.y-3.23)) < 0. && length(vAt.xz*vec2(.75,1.)) < 6.*uShape.z) discard;
#endif
    vec3 v = normalize(uEye-vAt), n = normalize(vNormal), t = normalize(vTangent), b = cross(n,t);
    int kind = int(vData.y+.5);
    vec2 uv = kind == 2 ? vec2(dot(vSkin.xz,t.xz)+.37*vData.x,vSkin.y < -.5 ? -1. : vAt.y) : vSkin.xz;
    vec4 broad = texture(uSkin,mat2(.86,.51,-.51,.86)*uv*.17+.11*vData.x), fine = texture(uSkin,mat2(.94,-.34,.34,.94)*uv*.47+.31);
    float far = length(uEye-vAt), ao = 1., rough, hot = 0.;
    vec3 body, f0, glow = vec3(0.);
    vec2 slope = broad.xy*.0045+fine.xy*.0034;
#ifdef ASH
    broad = texture(uDust,mat2(.86,.51,-.51,.86)*uv*.13);
    fine = texture(uDust,mat2(.94,-.34,.34,.94)*uv*.41+.31);
    vec4 grain = texture(uDust,mat2(.6,.8,-.8,.6)*uv*1.17+.77);
    slope = broad.xy*.017+fine.xy*.0085+grain.xy*.0036;
    body = mix(vec3(.045,.036,.031),vec3(.17,.135,.112),smoothstep(.12,.6,fine.z*.6+grain.z*.4))*(.45+.95*broad.w);
    f0 = vec3(.03);
    rough = .92;
    float inside = smoothstep(3.7,3.2,length(vAt.xz*vec2(.77,1.)));
    ao = (.25+.75*smoothstep(0.,.55,vData.z))*mix(1.,.3+.4*smoothstep(0.,.5,vData.w),inside*uClose);
    float speck = smoothstep(.70,.8,texture(uSkin,mat2(.3,.95,-.95,.3)*uv*5.1).z)*smoothstep(.45,.6,grain.w); // filings that came down
    glow += vec3(1.,.36,.08)*speck*.5*exp(-1.1*max(0.,length(vAt.xz-uLamp[1].xz)-.4));
#else
    float rust = smoothstep(.44,.74,broad.w+.25*(fine.w-.5));
    vec4 pit = texture(uSkin,mat2(.78,.62,-.62,.78)*uv*1.05+.19);
    slope += pit.xy*.0048;
    float flake = smoothstep(.3,.62,.5*pit.z+.5*fine.z);
    body = mix(vec3(.042,.04,.041),vec3(.085,.043,.025),rust*.5)*(.12+1.5*flake);
    f0 = mix(vec3(.12,.1,.088),vec3(.07,.035,.018),rust);
    rough = mix(.5,.78,rust);
    float edge = vData.z;
    if (kind == 0) hot = (1.-smoothstep(.0,.045,edge+.05*(fine.w-.5)))*.3*smoothstep(.47,.68,fine.w)+.012*exp(-edge*8.);
    if (kind == 1) { // the cut: molten in places, cooler where it looks away from the lens
        float face = smoothstep(-.8,.75,dot(normalize(vNormal.xz+1e-4),vec2(.62,.78))), own = fract(sin(dot(vec2(vData.x,floor(atan(vNormal.x,vNormal.z)*3.)),vec2(12.99,78.23)))*43758.5);
        float scale = .5*pit.z+.3*fine.z+.35*pit.w; // the fire has eaten the edge: scales of slag over straw-coloured steel
        hot = (.03+.6*face*face*(.35+.8*own))*(.07+1.35*smoothstep(.38,.66,scale))*(.65+.55*smoothstep(.35,.65,broad.w))*(1.1-.3*edge);
        hot *= 1.+uGlint.y*3.*exp(-90.*pow(abs(fract(vData.w*.45-uGlint.x+.13*vData.x)-.5),2.));
    }
    if (kind == 2) {
        hot = .05*exp(-14.*max(0.,edge-.02))*(.2+1.1*fine.w);
        slope = vec2(broad.x*.006,broad.y*.002)+fine.xy*.003;
#ifdef SHAFT
        ao = .75;
#else
        ao = mix(1.,.3+.7*smoothstep(-.05,.75,vAt.y),uClose);
#endif
    }
    if (kind == 3) { // worn gold on the labyrinth
        float worn = smoothstep(.0,.13,.5*fine.w+.5*broad.w+.09*fine.z-.77+.1*sin(vSkin.x*.9+vSkin.z*.7+1.2)+.5*(pit.w-.5)+.25*(pit.z-.5));
        body = mix(body,vec3(.25,.098,.02)*(.25+1.3*flake),worn*.85);
        f0 = mix(f0,vec3(.3,.15,.04),worn);
        rough = mix(rough,.5,worn);
        glow += vec3(1.,.36,.06)*worn*(.01+.09*pit.z*pit.z)*(1.+5.*vHeat);
    }
    if (kind == 4) { frag = vec4(vec3(1.,.72,.38)*(7.+5.*vHeat),1.); return; }
    // Iron remembers the fire: from dull red over orange to straw.
    float heat = hot*vHeat*uGlint.z;
    glow += heat*mix(vec3(1.,.17,.02),vec3(1.,.47,.12),smoothstep(.1,.95,heat))*1.75;
#endif
    n = normalize(n-t*slope.x-b*slope.y*(kind == 2 ? 1. : -1.));
    float sun = shade(vAt,normalize(vNormal));
    vec3 c = lit(n,v,uKey,body,f0,rough)*vec3(1.,.75,.52)*uGlint.w*sun;
    c += lit(n,v,normalize(vec3(.62,.5,.6)),body,f0,rough)*vec3(1.,.6,.38)*.16*ao; // a weak bounce from the lens side
    c += body*(.5+.5*n.y)*vec3(.06,.055,.06)*ao;
    for (int i=0; i<3; i++) {
        vec3 l = uLamp[i].xyz-vAt;
        float d = dot(l,l);
        c += (body+.25*f0)*vec3(1.,.42,.13)*uLamp[i].w*max(0.,dot(n,l)/sqrt(d)+.12)/(d+.14);
    }
    c += glow;
    float deep = smoothstep(-2.5,-15.,vAt.y)*uShape.z;
    c = mix(c,vec3(1.,.27,.045)*deep*(.25+.9*deep),.85*deep);
    c *= mix(1.,.05,smoothstep(7.,14.5,length(vAt.xz)));
    frag = vec4(max(c,0.),far);
}
