// Ash: burnt sheets, thin and curled. They belong to a tree, or hang close to the lens.
precision highp float;
uniform vec3 cameraPosition;
uniform vec4 uBox; // the air around the lens: centre, half size. It is endless: the same flakes come round again
uniform float uSize, uShutter, uNear;
uniform vec3 uFlight; // how far the lens travels while the shutter is open
in vec3 position;
in vec2 aSeat;
out vec3 vP, vN;
out vec2 vCell;
out vec3 vSeed;
out float vDepth, vAir;
void main() {
    vec4 h = hash4(aSeat.y*1.31+aSeat.x*57.7+11.), g = hash4(aSeat.y*.77+aSeat.x*91.3+200.);
    vec3 p, o, n;
    mat3 M;
    float size, t;
    #ifdef LOOSE
        // On its way up out of the ground, for ever. Time turns, and it sinks.
        float lift = .1+.35*h.w, a = uAge*(.5+.9*g.x)+6.28*g.y, run = .55*uForce*(.35+g.x);
        vec3 drift = vec3(sin(a),.3*cos(2.*a),cos(.8*a+g.z*6.))*(.05+.16*g.w)-vec3(0.,lift*uAge,0.)+uPush*run*(1.-exp(-2.6*uTau));
        vec3 q = fract(h.xyz+(drift-uBox.xyz)/(2.*uBox.w))*2.-1.;
        p = uBox.xyz+uBox.w*q;
        o = p-uPush*run*2.6*exp(-2.6*uTau)*uShutter+vec3(0.,lift*uShutter,0.);
        n = unit(g.xyz-.5);
        M = spin(unit(h.zxy-.5),a*.7+uTick*step(g.z,.12)*.8);
        size = uSize*(.28+2.1*pow(g.w,5.))*step(h.w*.999,uNear)*step(0.,p.y);
        vec3 rim = smoothstep(1.,.84,abs(q));
        size *= rim.x*rim.y*rim.z;
        size *= smoothstep(2.*size,6.*size,length(p-cameraPosition));
        t = .4+g.x;
    #else
        int i = int(aSeat.x);
        vec4 T = tree(i,0), S = tree(i,1), H = tree(i,2);
        float y = mix(S.x,S.y,h.y), a = 6.28318*h.x, R = girth(T,y,H);
        n = unit(vec3(cos(a),.5*(g.x-.5),sin(a)));
        vec3 C = spine(T,y)+(R+.03*g.y)*n;
        t = aloft(C,h,T.w)+.02*g.z;
        p = fly(C,n,h,t);
        o = fly(C,n,h,max(0.,t-uShutter));
        M = tumble(h,t)*spin(n,6.28*g.w+uFlutter*.6*step(g.x,.1));
        size = uSize*(.16+1.25*pow(g.w,5.))*whole(h)*step(y,H.x)*(1.-uSeal)*smoothstep(.06,.4,length(p-cameraPosition));
    #endif
    size *= shaped(p,.7*size);
    vec3 side = unit(cross(n,vec3(.02,1.,.01))), up = cross(side,n);
    vec2 k = position.xy;
    float curl = 1.4*(g.y-.3), fold = 1.1*(g.z-.5);
    vec3 X = side*k.x*(.55+.5*h.w)+up*k.y+n*(curl*k.y*k.y+fold*k.x*k.x+.25*k.x*k.y*(g.x-.5));
    vN = M*unit(n-up*2.*curl*k.y-side*2.*fold*k.x);
    vP = p+M*X*size+(p-o-uFlight)*k.y*1.2;
    vCell = k;
    vSeed = vec3(h.z,g.w,g.x+1.-shaped(p,.22*size)); // a blurred ember would be a red ball
    vAir = t;
    vec4 e = viewMatrix*vec4(vP,1.);
    vDepth = -e.z;
    gl_Position = size > .0005 ? projectionMatrix*e : vec4(2.,2.,2.,1.);
}
