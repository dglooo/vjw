// Half size: mist that stands in the gaps and drifts out of them. It has no light of its own.
precision highp float;
uniform highp sampler2D uWorld;
uniform highp sampler2D uVeil;
uniform highp sampler3D uNoise;
uniform vec2 uRes;
uniform vec4 uMist; // how much, how far it climbs; the low haze: how bright, how high
uniform float uTime, uFrame;
out vec4 frag;
void main() {
    vec2 uv = gl_FragCoord.xy/uRes;
    vec3 dir = uLook*vec3((uv*2.-1.)*uTan,1.);
    float near = textureLod(uWorld,uv,0.).w, far = min(48.,1./max(near,.001)), T = 1., glow = 0.;
    // Sixteen places between two steps, one to each texel of a 4 x 4 tile (Bayer's order): the mean over any tile has all of them, so mix.frag leaves no pattern.
    ivec2 b = ivec2(gl_FragCoord.xy)&3, q = b^ivec2(b.y,0);
    float j = (float((q.x&1)*8+(b.y&1)*4+(q.x&2)+(b.y>>1))+.5)/16., was = .15;
    for (int i=0; i<STEPS; i++) {
        float t = .15+(far-.15)*pow((float(i)+j)/float(STEPS),1.8), dt = t-was;
        was = t;
        vec3 p = uEyeAt+dir*t;
        vec4 m = texture(uVeil,(p.xz+.5)/128.);
        float up = p.y-m.x, n = texture(uNoise,p*vec3(.055,.04,.055)-vec3(0.,.02*uTime,.006*uTime)).r*.6+texture(uNoise,p*.17+vec3(.02*uTime,-.05*uTime,0.)).g*.25+texture(uNoise,p*.41-vec3(0.,.09*uTime,0.)).b*.15;
        float wisp = smoothstep(.36,.76,n), rise = mix(1.,uMist.y,smoothstep(-1.5,-4.,m.x)), thick = exp(-max(0.,up)/((.1+.7*wisp)*rise))*(.02+2.4*wisp*wisp)*exp(-.06*t);
        // Haze lies on the ground wherever light comes out of it: brightest down there, gone a little higher. It is smooth, it only drifts.
        float l = textureLod(uVeil,(p.xz+.5)/128.,2.2+.25*max(0.,p.y)).y, low = min(1.,l*l)*exp(-max(0.,p.y)/(uMist.w*(.6+.8*n)))*(.4+1.2*smoothstep(.3,.8,n))*smoothstep(-6.,-1.,p.y)*(.2+.8*smoothstep(4.,12.,t)); // thin before the lens
        glow += T*(.3*min(1.,m.y)*thick+uMist.z*low)*dt;
        T *= exp(-.05*thick*dt*uMist.x);
    }
    frag = vec4(0.,uMist.x*glow,T,near);
}
