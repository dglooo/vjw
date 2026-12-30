// What every surface of the hall shares: the lens, the one low sun, the plates that nobody sees, and the plaster.
uniform highp sampler2D uForms, uPlaster, uSand;
uniform highp sampler3D uStone;
uniform vec3 uEyeAt, uSun, uFocus; // focus distance, px of blur at infinity, limit
uniform mat3 uLook;
uniform vec2 uTan;
uniform vec4 uCast[4*CASTS];
uniform float uSwap, uShade; // light and shadow trade places; the light that finds its way into the shade
uniform vec3 uSlice[3]; // the opening for the yellow light
uniform float uGlow;
vec4 clip(vec3 p) { vec3 v = (p-uEyeAt)*uLook; return vec4(v.xy/uTan,1.0008*v.z-.08,v.z); } // from .04 to 100
float depthOf(float z) { return .5*(1.0008-.08/z)+.5; }
vec4 seen(float bone, float yellow, float z) { return vec4(bone,yellow,clamp(uFocus.y*(uFocus.x/z-1.),-uFocus.z,uFocus.z),1./z); }
float form(float k, vec2 p) {
    if (k > 5.5) return p.y; // everything below a line
    vec2 q = clamp(p,-SPAN,SPAN);
    return textureLod(uForms,(vec2(mod(k,3.),floor(k/3.+.01))+.5+.499*q/SPAN)/vec2(3.,2.),0.).r+length(p-q);
}
// Every shadow is a real projection. A plate hangs somewhere between this point and the sun: where does the ray cross it?
float sunlight(vec3 P, float own) {
    vec2 Q = P.xz-uSun.xz*(P.y/uSun.y);
    float lit = 1.;
    for (int i=0; i<CASTS; i++) {
        vec4 a = uCast[4*i], b = uCast[4*i+1], c = uCast[4*i+2], e = uCast[4*i+3];
        if (e.y <= 0. || e.w == own) continue;
        vec2 p = vec2(dot(a.xy,Q),dot(a.zw,Q))+b.xy;
        float h = b.z+dot(p,c.xy)-P.y, d = mix(form(c.z,p),form(c.w,p),e.x)-b.w, w = clamp(fwidth(d),1e-4,.2)*.75+.0016*max(h,0.)*e.z;
        lit *= mix(1.,smoothstep(-w,w,d),step(0.,h));
    }
    return mix(lit,1.-lit,uSwap);
}
struct Skin { vec2 slope; float high, tone; };
const float COARSE = .13, FINE = .03; // how deep the two scales of the relief go
Skin skin(vec2 at, vec2 near) { // two samples of the same square: the cracks and swells, and the sand and pores
    vec4 a = texture(uPlaster,at/9.), b = texture(uSand,near.yx/2.3+.37);
    return Skin(a.xy*COARSE/9.+b.yx*FINE/2.3,a.z*COARSE+b.z*FINE,a.w*b.w);
}
// Relief stands in its own light. `l` is the sun in the frame of the surface, z away from it.
float relief(vec2 at, vec2 near, float high, vec3 l, float lod) {
    float top = .82*(COARSE+FINE)-high, shade = 0.;
    if (l.z <= .02 || top <= 0.) return 1.;
    vec2 run = l.xy/max(l.z,.16);
    for (int i=1; i<=6; i++) {
        float up = top*float(i)/6., h = textureLod(uPlaster,(at+run*up)/9.,lod).z*COARSE+textureLod(uSand,(near.yx+run.yx*up)/2.3+.37,lod+1.).z*FINE;
        shade = max(shade,(h-high-up)/(.004+.09*up));
    }
    return 1.-clamp(shade,0.,1.);
}
// The yellow opening warms what lies next to it.
float warm(vec3 P, vec3 N) {
    vec3 a = uSlice[0], b = uSlice[1], c = uSlice[2], e = c-a, m = P-a;
    vec3 q = a+e*clamp(dot(m,e)/dot(e,e),0.,1.), d = q+.25*(b-a)-P;
    float r = dot(d,d);
    return uGlow*max(0.,.05+.95*dot(N,d)/sqrt(r+1e-4))*exp(-.9*sqrt(r))/(1.+.7*r);
}
