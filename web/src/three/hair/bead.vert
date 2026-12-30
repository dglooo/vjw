// A drop on a hair. It creeps, waits, runs on, and a hat pushes it a step further. Or a kick throws it off.
precision highp float;
uniform vec4 uBead; // size m, the way so far · thrown off: size m, speed m/s
uniform float uFall; // 0: round the giant nothing falls
in vec3 position;
in vec2 aSeat; // lock, drop
out vec2 vCell;
out float vZ, vGo;
void main() {
    int i = int(aSeat.x);
    vec4 h = hash4(aSeat.y*5.3+data(i,0).y*77.);
#ifdef THROWN
    float t = uKicks[int(aSeat.y)%4]-.08-.2*h.x, k, off, loose, s;
    vec3 T, N, P = hair(i,floor(h.z*160.),.45+.55*h.y,T,N,k,off,loose,s), v = uBead.w*(vec3(uJerk.x,.35,uJerk.y)*(.3+.8*h.w)+1.8*vec3(h.x-.5,h.y-.4,h.z-.5));
    P += v*t-vec3(0.,2.*uFall*uBead.w*t*t,0.);
    float size = P.y > 0. && t > 0. ? uBead.z*(.4+h.w*h.x)*smoothstep(.9,.5,t) : 0.;
    vec4 e = viewMatrix*vec4(P,1.);
    vec2 way = (viewMatrix*vec4(v-vec3(0.,4.*uFall*uBead.w*t,0.),0.)).xy, c = vec2(position.x*2.,position.y*2.-1.);
    float fast = length(way)+1e-4;
    way /= fast;
    e.xy += size*(c.x*vec2(-way.y,way.x)+c.y*way*(1.+.006*fast/uBead.z));
#else
    float way = h.x+uBead.y*(.04+.1*h.y*h.y), n = floor(way*6.), run = (n+h.z+smoothstep(.72,1.,fract(way*6.)))/6.+.007*(uTick+uTwitch), y = fract(run), k, off, loose, s;
    vec3 T, N, P = hair(i,floor(h.z*160.),y,T,N,k,off,loose,s);
    float size = uBead.x*(.35+.9*h.w*h.w)*smoothstep(0.,.04,y)*smoothstep(1.,.97,y);
    vec4 e = viewMatrix*vec4(P,1.);
    vec2 c = vec2(position.x*2.,position.y*2.-1.);
    e.xy += c*size*vec2(1.,1.35+.5*smoothstep(.75,.95,fract(way*6.)));
#endif
    vCell = c;
    vZ = -e.z;
    vGo = h.y;
    gl_Position = size > 0. ? projectionMatrix*e : vec4(2.,2.,2.,1.);
}
