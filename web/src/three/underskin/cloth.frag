// Heavy black cloth, soaked through. It takes no light of its own: ridges, a film of water and the glow of thin places.
precision highp float;
uniform sampler2D uNormal, uStrain, uDepth, uCrease;
uniform vec3 cameraPosition, uLamp;
uniform vec2 uCreaseSize, uHot;
uniform float uLampGain, uThin, uNarrow, uFlow, uTremble, uFree, uSoak;
in vec2 vUv;
in vec3 vP;
in float vDepth;
out vec4 frag;

vec4 spline(sampler2D t, vec2 g) {
    vec2 i = floor(g), f = g-i, h = 1.-f;
    vec2 a = h*h*h/6., b = (4.-6.*f*f+3.*f*f*f)/6., c = (4.-6.*h*h+3.*h*h*h)/6., d = f*f*f/6.;
    vec2 p = a+b, q = c+d, s = i-.5+b/p, r = i+1.5+d/q, k = 1./vec2(GRID);
    return p.y*(p.x*textureLod(t,vec2(s.x,s.y)*k,0.)+q.x*textureLod(t,vec2(r.x,s.y)*k,0.))
        +q.y*(p.x*textureLod(t,vec2(s.x,r.y)*k,0.)+q.x*textureLod(t,vec2(r.x,r.y)*k,0.));
}
float ggx(vec3 n, vec3 v, vec3 l, float a) {
    vec3 h = normalize(v+l);
    float nh = max(0.,dot(n,h)), nl = max(0.,dot(n,l)), nv = max(.03,dot(n,v)), a2 = a*a, d = nh*nh*(a2-1.)+1.;
    float k = a*.5, g = 1./((nl*(1.-k)+k)*(nv*(1.-k)+k)), f = .04+.96*pow(1.-max(0.,dot(v,h)),5.);
    return a2/(3.14159*d*d)*g*.25*f*nl;
}
void main() {
    // A frayed hem.
    vec2 m = vUv*SHEET, rim = min(m,SHEET-m);
    float hem = min(rim.x,rim.y), fray = noiseAt(m*vec2(7.,7.)).r*.12+noiseAt(m*29.).g*.05;
    if (hem<fray) discard;
    vec2 g = vUv*vec2(GRID-1)+.5;
    vec4 N = spline(uNormal,g), K = spline(uStrain,g), D = spline(uDepth,g);
    vec3 v = normalize(cameraPosition-vP), n0 = normalize(N.xyz);
    float face = dot(n0,v)<0. ? -1. : 1.;

    vec3 px = dFdx(vP), py = dFdy(vP);
    vec2 mx = dFdx(m), my = dFdy(m);
    float det = mx.x*my.y-mx.y*my.x, wide = length(mx)+length(my);
    det = abs(det)<1e-9 ? 1e-9 : det;
    vec3 T = (px*my.y-py*mx.y)/det, B = (py*mx.x-px*my.x)/det;
    // Folds along the load, then the weave, then the beads that hang in it.
    vec2 e = 1./uCreaseSize;
    float lod = log2(max(1.,wide*uCreaseSize.x/SHEET.x*.6));
    vec2 slope = vec2(textureLod(uCrease,vUv+vec2(e.x,0.),lod).r-textureLod(uCrease,vUv-vec2(e.x,0.),lod).r,
        textureLod(uCrease,vUv+vec2(0.,e.y),lod).r-textureLod(uCrease,vUv-vec2(0.,e.y),lod).r)/(2.*SHEET*e);
    float load = smoothstep(.0,.05,K.w), loose = smoothstep(.03,.35,K.z), pulled = length(K.xy);
    slope *= (.004+.022*pulled*load+.03*loose)*(1.-.85*D.z); // pulled tight over skin
    float near = (1.-smoothstep(.0025,.007,wide))*smoothstep(.1,.75,dot(n0,v)*face)*(1.-.9*uNarrow);
    vec2 thread = m*620.;
    slope += near*.32*vec2(cos(thread.x)*(.6+.4*sin(thread.y*.5)),cos(thread.y)*(.6+.4*sin(thread.x*.5)));
    vec4 rough = noiseAt(m*41.), damp = noiseAt(m*vec2(5.1,.9)+vec2(3.,.22*uFlow)); // the film creeps down
    slope += (.1*(rough.rg-.5)+.09*(noiseAt(m*97.).ba-.5))*(1.-smoothstep(.01,.05,wide));
    // Beads hang in the weave. The heavy ones run, a hat shakes them all.
    vec2 q = m/.15;
    q.y += .5*uFlow*smoothstep(.75,1.,noiseAt(vec2(floor(q.x),7.)).r);
    vec4 h = noiseAt(floor(q));
    vec2 b = (fract(q)-.5-.5*(h.xy-.5)+vec2(.05,.12)*uTremble*(h.zw-.3))/(.06+.2*h.z*h.z);
    float bead = (1.-smoothstep(.8,1.,dot(b,b)))*(1.-smoothstep(.004,.016,wide))*uSoak*(1.-.8*uNarrow);
    slope = mix(slope,.9*b,min(1.,bead));
    vec3 n = normalize(n0-T*slope.x-B*slope.y)*face;
    float nv = max(.02,dot(n,v)), film = max(min(1.,bead),smoothstep(.35,.75,.6*damp.r+.4*rough.b+.25*K.z));

    float lit = uFree>.5 ? 1. : mix(N.w,1.,min(.6,2.*uNarrow))*mix(1.,D.x,.5), open = mix(1.,D.x*D.x,.8);
    // One lamp at the edge of the sheet, almost in its plane. A weaker answer comes from over the other shoulder.
    vec3 l = normalize(uLamp), l2 = normalize(vec3(-uLamp.x,.95,.42));
    vec2 from = (vP.xy-uHot)/vec2(5.2,4.2);
    float gain = uGlow*uLampGain*(.22+.78*exp(-.5*dot(from,from)))*(.12+.88*lit);
    float value = gain*.045*max(0.,dot(n,l))+uGlow*uLampGain*.008*max(0.,dot(n,l2))*open;
    float broad = .35-.08*film, shine = uSoak*(.15+.85*film);
    value += gain*(.9*ggx(n,v,l,broad)+shine*.5*ggx(n,v,l,.12));
    value += uGlow*uLampGain*open*.16*(ggx(n,v,l2,.3)+shine*.6*ggx(n,v,l2,.12));
    // The lit fog around the sheet lies on every wet edge.
    float fresnel = .03+.9*pow(1.-nv,4.);
    value += fog(reflect(-v,n))*fresnel*open*(.35+.65*film)*uSoak*.8;
    // Stretched threads let the fog behind them through, unless somebody stands there.
    float thin = .012+uThin*(.25*load+.75*smoothstep(.02,.1,K.w));
    value += fog(-v)*thin*mix(D.y,1.,uFree*.6)*exp(-.25/nv)*1.3;
    // Before the tear the lamp closes to a crack: a red line along every edge, thin on the side that turns away.
    float edge = pow(1.-nv,2.2), lean = dot(n,normalize(vec3(uLamp.xy,.1)));
    float line = edge*(1.7*pow(max(0.,lean),1.5)*(.55+.45*lit)+.5*edge*smoothstep(.2,-.7,lean));
    value = mix(value,uGlow*uLampGain*(.45*line+.2*ggx(n,v,l,.2)*lit),uNarrow);
    float far = exp(-uHaze*max(0.,vDepth-uClear));
    frag = vec4(value*far,far,1./max(vDepth,.05),1.);
}
