// One hair, or the dark heart of a lock.
precision highp float;
uniform float uThin; // half a hair is drawn at least this wide, pixels
uniform vec3 uRim, uCold; // towards the red light that grazes the hair, and the faint one at our back
uniform vec4 uLight; // red, how much of it comes through, cold, the light that runs with the wave
uniform vec3 uGloss; // how rough, how far the scales of a hair lean, what it gets from the fog all around
in vec3 position; // x: -.5….5 across, y: 0…1 along
in vec2 aSeat; // lock, hair
out vec3 vHair; // across, coverage, depth
out vec2 vLit;
out float vOver; // m above the water, or below it for the double
void main() {
    int i = int(aSeat.x);
    vec4 L = data(i,0), M = data(i,1);
    vec3 T, N;
    vec4 h = hash4(aSeat.y*3.7+L.y*91.);
    float k, off, loose, s, seed = h.x;
#ifdef HEART
    s = mix(L.z,L.w,position.y);
    vec3 P = spine(i,s,L.y,T);
    if (uFlip > .5) { P.y = -P.y; T.y = -T.y; }
    float wide = L.x*mix(.6,.0,smoothstep(.2,1.,s/.72))*smoothstep(0.,.1,s);
#else
    vec3 P = hair(i,aSeat.y,position.y,T,N,k,off,loose,s);
    float wide = M.x*(1.+.8*uFlip)*(.5+seed*seed)*(1.-.8*smoothstep(.5,1.,k))*(1.-.35*loose)*smoothstep(0.,.03,s-.06*h.y);
#endif
    vec3 V = unit(cameraPosition-P), side = unit(cross(T,V));
    float z = max(.02,-(viewMatrix*vec4(P,1.)).z), px = .5*projectionMatrix[1][1]*uRes.y/z, w = wide*px;
    float cover = min(1.,w/uThin);
    // Below one sample of four the dither would chop a line into dashes. So a few hairs keep a whole sample, and the others end.
    vHair = vec3(2.*position.x,cover < .3 ? .3*step(.3*h.z,cover) : cover,z);
    vLit = vec2(0.);
#ifdef HEART
    P -= .3*L.x*V;
#else
    // Light in black, wet hair. It comes round the lock and through its edges and its thin ends.
    N = unit(N+1e-4);
    float rim = dot(N,side), shade = exp(-3.6*(1.-.8*smoothstep(.55,1.,k))*(1.-.93*rim*rim)), along = dot(T,uRim);
    float tilt = uGloss.y*(seed-.5)+.05*(noiseAt(vec2(s*31.,seed*211.)).r-.5), band = uLight.w*pow(.5+.5*cos(bandAt(node(i,0),s)),14.);
    vec3 red = hairLight(T,V,uRim,tilt,uGloss.x), cold = hairLight(T,V,uCold,tilt,uGloss.x*.8);
    vLit = through(z)*vec2(uLight.x*(1.5*red.x+uLight.y*red.y*shade+.35*red.z+uGloss.z*(1.-along*along)*(.3+.7*seed))*(1.+band),
        uLight.z*(cold.x+.4*cold.z)*(.4+.6*max(0.,dot(N,V)))*(1.+.6*band));
#endif
    P += side*position.x*2.*max(w,uThin)/px;
    vOver = uFlip > .5 ? -P.y : P.y;
    gl_Position = L.x > 0. && L.w > L.z ? projectionMatrix*viewMatrix*vec4(P,1.) : vec4(2.,2.,2.,1.);
}
