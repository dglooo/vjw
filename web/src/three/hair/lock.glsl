// Where a lock runs, where each of its hairs runs, and everything that moves them besides their own weight.
uniform mat4 viewMatrix, projectionMatrix;
uniform vec3 cameraPosition;
uniform highp sampler2D uGuides, uLocks; // node by lock · 0: radius, seed, from, to · 1: half a hair's width m, waves in it, its length m
uniform vec2 uRes, uJerk;
uniform vec4 uWave; // height, phase, waves along the lock, how far the front leans over the wood
uniform float uKicks[4], uWhip, uShut, uGap, uPart, uTick, uTwitch, uFlip, uStray;
const int NODES = 24;

vec4 data(int i, int row) { return texelFetch(uLocks,ivec2(i,row),0); }
vec3 node(int i, int n) { return texelFetch(uGuides,ivec2(clamp(n,0,NODES-1),i),0).xyz; }
float bandAt(vec3 root, float s) { return uWave.w*(root.x+.4*root.z)+s*uWave.z-uWave.y; }
vec3 spine(int i, float s, float seed, out vec3 T) {
    float f = s*float(NODES-1), n = min(floor(f),float(NODES-2)), u = f-n;
    int k = int(n);
    vec3 a = node(i,k-1), b = node(i,k), c = node(i,k+1), d = node(i,k+2), root = node(i,0), p = .5*(c-a), q = .5*(d-b);
    vec3 A = 2.*b-2.*c+p+q, B = 3.*c-3.*b-2.*p-q, P = ((A*u+B)*u+p)*u+b;
    float long_ = max(.1,length(c-b)*float(NODES-1));
    T = unit((3.*A*u+2.*B)*u+p+vec3(0.,-1e-4,0.));
    // The bass: one heavy wave from the roots to the ends.
    float w = bandAt(root,s), big = uWave.x*smoothstep(0.,.5,s);
    vec3 D = vec3(1.,0.,.35);
    P += D*big*sin(w);
    T += D*big*uWave.z*cos(w)/long_;
    // The kick: a whip that runs to the end and grows on its way.
    for (int j=0; j<4; j++) {
        float at = 3.4*max(0.,uKicks[j]-.06*seed), e = (s-at)/.085, h = uWhip*(.2+1.1*s)*exp(-e*e-1.1*at);
        P.xz += uJerk*h;
        T.xz -= uJerk*h*2.*e/.085/long_;
    }
    T = unit(T);
    if (uGap > 0.) { // the curtains close lock by lock
        float late = fract(seed*7.31);
        P.x += sign(root.x)*uGap*(1.-smoothstep(late,late+.45,uShut*1.45))*(.8+.4*fract(seed*3.17));
    }
    if (uPart > 0.) { // they let the lens through
        vec3 e = P-cameraPosition;
        vec3 right = vec3(viewMatrix[0][0],0.,viewMatrix[2][0]);
        float x = dot(e,right), near = smoothstep(3.2,.4,length(e.xz));
        P += right*(x < 0. ? -1. : 1.)*near*max(0.,uPart-abs(x));
    }
    return P;
}
/** Hair `j` of lock `i`, `y` along what the lens can see. Wet hairs cling to a few points, and those cling to each other.
    `k`: along the hair, `off`: from the middle of the lock, `loose`: a single hair that belongs to nobody. */
vec3 hair(int i, float j, float y, out vec3 T, out vec3 N, out float k, out float off, out float loose, out float s) {
    vec4 L = data(i,0), h = hash4(j*1.93+L.y*977.+3.), g = hash4(j*.71+L.y*331.+50.);
    float q = floor(h.x*9.), turn = q*2.4+L.y*40.;
    vec4 c = hash4(q*5.7+L.y*613.);
    float end = mix(.66,1.,c.x), stop = end*(1.-.07*h.y*h.y);
    s = mix(min(L.z,stop),min(L.w,stop),y);
    k = min(1.,s/end);
    vec3 P = spine(i,s,L.y,T), S = unit(cross(T,vec3(.17,.06,1.))), B = cross(S,T);
    // Loose at the root, gathered below, every point with an end of its own.
    loose = step(.972,g.x);
    float wet = smoothstep(0.,.2,s), a = 6.28318*h.y, r = sqrt(h.z), twist = 2.1*s*(c.y-.5)*4.;
    vec2 spot = q == 0. ? vec2(0.) : .62*vec2(cos(turn+twist),sin(turn+twist)), own = r*vec2(cos(a+3.*twist),sin(a+3.*twist));
    vec2 o = mix(own,spot*mix(.8,.34+.2*c.z,smoothstep(.1,.75,k))+own*mix(.42,.015,smoothstep(.45,1.,k)),wet);
    o += .05*(1.-.6*k)*vec2(sin(s*43.+h.w*6.3),cos(s*37.+g.y*6.3));
    vec4 was = hash4(j+uTick*7.), is = hash4(j+uTick*7.+7.); // the hats make the loose ones twitch
    o += uStray*loose*s*(2.4*(g.zw-.5)+1.1*vec2(sin(s*9.+g.w*30.),cos(s*7.+h.w*30.))+1.6*s*(mix(was.xy,is.xy,uTwitch)-.5));
    // Wet hair dries in waves, every point a little out of step.
    vec4 M = data(i,1);
    float a0 = L.y*40.+2.4*c.y, a1 = 6.28318*M.y*s+a0, a2 = 4.9*M.y*s+2.*a0, curl = .3*wet*(.4+.6*c.w);
    o += curl*vec2(sin(a1),cos(a2));
    N = S*o.x+B*o.y;
    off = length(o);
    P += L.x*N;
    T = unit(T+L.x/M.z*curl*M.y*(S*6.28318*cos(a1)-B*4.9*sin(a2)));
    if (uFlip > .5) { // the double in the water
        P.y = -P.y;
        T.y = -T.y;
        N.y = -N.y;
        vec3 e = P-cameraPosition; // the ray to it crosses the water here
        P.xz += P.y*1.6*ripple(cameraPosition.xz+e.xz*cameraPosition.y/max(.01,cameraPosition.y-P.y));
    }
    return P;
}
