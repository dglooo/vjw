// Bark that burnt to char: blocks with a round top and steep walls. Long splits run up the grain, short ones cross it.
precision highp float;
uniform vec3 cameraPosition;
uniform float uThick;
in vec3 position; // z = 1 on the outer ring, which folds down to the wood
in vec2 aSeat; // tree, place
out vec3 vP, vN;
out vec2 vCell, vBark;
out vec3 vSeed;
out float vDepth, vWall, vAir, vHot;
// Where the split beside a column of plates runs. Neighbours share it, so whole wood has no holes.
float split(float c, float y, vec4 S, float seed) {
    return c+.95*(noiseAt(vec2(mod(c,S.z)*3.7+seed*50.,y*2.6)).r-.5)+1.1*sin(1.7*y+40.*seed)+.45*sin(4.3*y+70.*seed)-.5;
}
void main() {
    int i = int(aSeat.x);
    vec4 T = tree(i,0), S = tree(i,1), H = tree(i,2), h = hash4(aSeat.y*1.7+T.w*997.+3.), g = hash4(aSeat.y*.91+T.w*313.+70.);
    float row = floor(aSeat.y/S.z), col = aSeat.y-row*S.z, up = (S.y-S.x)/S.w, wide = 6.28318/S.z;
    float lo = .8*(h.y-.5)-.5, hi = .8*(hash4((aSeat.y+S.z)*1.7+T.w*997.+3.).y-.5)+.5; // long plates and short ones
    float y = S.x+(row+fract(col*.618+T.w*9.)+.5*(lo+hi))*up, a = .5*(split(col,y,S,T.w)+split(col+1.,y,S,T.w))*wide+T.w*6., R = girth(T,y,H);
    // Whole wood is seamless. In the quiet the plates only keep the shape of it.
    vec2 k = position.xy, fit = mix((vec2(.74,.76)+.22*g.xy)*vec2(1.,g.w > .86 ? 1.9 : 1.),vec2(1.12),uSeal);
    k += .22*(h.w-.5)*(1.-uSeal)*vec2(-k.y*up/(wide*R),k.x*wide*R/up)+(1.-.6*uSeal)*(.36+.05*position.z)*(noiseAt(k*2.6+h.zw*99.).xy-.5);
    float dent = 0., lip = 1., shift = 0.;
    if (i == 0) { // the last crack: its lips are pushed aside and stand up
        float off = turned(a-crackAt(y)), open = gape(y);
        lip = off < 0. ? -1. : 1.;
        dent = exp(-abs(off)/.3)*min(1.,open*9.);
        a += shift = lip*.5*open*exp(-abs(off)/.3);
    }
    float thick = uThick*min(wide*R,up), yy = y+k.y*(hi-lo)*up*fit.y, aa = mix(split(col,yy,S,T.w),split(col+1.,yy,S,T.w),.5+k.x*fit.x)*wide+T.w*6.+shift;
    if (i == 0) aa += lip*max(0.,gape(yy)-lip*turned(aa-crackAt(yy)))*step(1e-4,gape(yy)); // no plate reaches over it
    float rr = R+thick*((1.-2.*dot(k,k))*.42+.12*(g.z-.5)-.95*position.z);
    vec3 n = vec3(cos(a),0.,sin(a)), side = vec3(-n.z,0.,n.x), nn = vec3(cos(aa),0.,sin(aa));
    vec3 C = spine(T,y)+R*n, X = spine(T,yy)+rr*nn-C, N = unit(nn+(side*k.x+vec3(0.,k.y,0.))*(1.7+5.*position.z));
    float t = aloft(C,h,T.w), broken = step(y,H.x-H.y*(.08+.4*g.w*g.w+1.5*T.z*(1.+cos(a-T.w*50.))));
    // Something always holds a little too loosely.
    vec3 tilt = unit(vec3(h.z-.5,.2,h.w-.5)+side*.3);
    mat3 M = tumble(h,t)*spin(tilt,(1.-uSeal)*(.26*g.w*g.w+.5*dent*(h.x-.2)+2.5*knock(h)));
    // In the air it is a splinter: a few large ones, and crumbs.
    float free = smoothstep(.0,.3,t), big = whole(h)*broken*mix(1.,.3+1.7*g.x*g.x*g.x,free)*(1.-.35*smoothstep(.3,2.5,t));
    X += free*(vec3(0.,2.2*g.y*g.y*X.y,0.)-.4*g.y*dot(X,side)*side);
    vec3 at = fly(C,n,h,t);
    big *= mix(1.,smoothstep(.2,.9,length(at-cameraPosition))*shaped(at,big*(.2+2.2*g.y*g.y)*up),smoothstep(.0,.2,t)); // nothing large flies into the glass
    vP = at+n*(knock(h)+(1.-uSeal)*thick*(.5*g.w*g.w+.6*dent))+M*X*big;
    vN = M*N;
    vCell = position.xy;
    vBark = vec2(a*T.z,y)+k*vec2(wide*T.z,up);
    vSeed = vec3(h.z,h.w,T.w);
    vWall = position.z;
    vAir = t;
    vHot = i == 0 ? dent : 0.;
    vec4 e = viewMatrix*vec4(vP,1.);
    vDepth = -e.z;
    gl_Position = big > .02 ? projectionMatrix*e : vec4(2.,2.,2.,1.);
}
