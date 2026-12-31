in vec3 position; // along, across, face and side
in vec2 aCell; // number, its share of a turn
out vec3 vPos, vN;
out vec4 vQ; // along, across, half width, side of the keel
out vec3 vAlong;
flat out vec4 vI; // two seeds, light of the arm, ambient light
flat out vec4 vJ; // length, lift, how flat, glint
float hash(float n) { return fract(sin(n*12.9898)*43758.5453); }
vec3 at(float t, float a) { vec2 h = horn(t); return vec3(h.x*cos(a),h.x*sin(a),h.y); }
vec3 root, A, B, U; float L, W, lean, curl, twist, bow, sideNow;
float wide(float u, float side) { // one long edge is a bow, the other is cut straight to both ends from a shoulder
    return side > 0. ? 4.*max(0.,u-u*u) : pow(max(0.,min(u/.42,(1.-u)/.58)),.86);
}
vec3 blade(vec2 q, float face) {
    float u = q.x, w = wide(u,sideNow), ph = lean+curl*u, r = twist*(.55+.6*u);
    vec3 c = root+L*(A*(sin(ph)-sin(lean))+U*(cos(lean)-cos(ph)))/curl, n = U*cos(ph)-A*sin(ph);
    c += B*L*bow*(u-u*u);
    vec3 b = B*cos(r)+n*sin(r), m = n*cos(r)-B*sin(r);
    float y = mix(-.34,sign(q.y),abs(q.y)); // the keel lies off the middle: a splinter, not a leaf
    return c+b*(y*w*W)+m*(face*.46*W*wide(u,-1.)*(1.-abs(q.y)));
}
float pow2(float x) { return x*x; }
void main() {
    float i = aCell.x, id = mod(i-uShift+10920.,10920.), m = i+uCoil.y, t = (m-N0)*uCoil.x;
    float a = TAU*fract(aCell.y+uCoil.z)+uCoil.w*(m-N0);
    vec3 p = at(t,a), out1 = at(t+.01,a)-p;
    float R = length(p.xy), S = sqrt(TAU*R*length(out1)*100.*uCoil.x), s1 = hash(id), s2 = hash(id+371.7);
    vec3 T = normalize(out1), C = vec3(-sin(a),cos(a),0.);
    U = normalize(cross(T,C)); // away from the wall
    // What lifts this scale: the ridges of the kick, one family of arms for the snare, the front of the drop.
    float crest = ridge(t), lift = crest, family = step(mod(mod(id,13.)+uSnap.x,4.),.5);
    lift += family*uSnap.y+uOpen.y*smoothstep(.35,-.35,t-uOpen.x);
    lift += .07*sin(uSnap.z+id*2.39996+t*3.);
    float flat_ = uOpen.z*(1.-min(1.,uOpen.y));
    float calm = mix(1.,smoothstep(-6.,-1.6,t),1.-uHorn.w); // the throat stays open
    lean = clamp(mix(.3+.12*(s1-.5)+.78*lift,.02,flat_)*mix(.3,1.,calm),.015,1.12);
    curl = (mix(.34,.05,flat_)-.34*clamp(lift,0.,1.))*mix(.3,1.,calm)+.011;
    float turn = mix(-.72,-1.02,flat_)+.14*(s2-.5)+.25*lift*(1.-uHorn.w);
    A = T*cos(turn)+C*sin(turn);
    B = cross(U,A);
    S *= .8+2.7*smoothstep(-.8,.45,t)*(1.-uHorn.w);
    S *= smoothstep(.25,.98,distance(p+U*S*.6+(T*.75-C*.66)*S,uEye)/S); // nothing grows into the lens
    L = S*(2.75+.45*(s2-.5))*(1.+.1*lift);
    W = S*.325*mix(1.,3.1,flat_); // lying down they close into armour
    twist = mix(-.62,-.1,flat_)-.25*lift;
    bow = -.3;
    // The drop tears them off the wall for a moment, wherever its front has just passed.
    float late = uSnap.w-(t+5.)/22., leap = late > 0. ? late/.07*exp(1.-late/.07) : 0.;
    lean = min(1.4,lean+.8*leap*(s1-.2));
    twist += leap*3.*(s2-.5);
    W *= 1.-.25*leap;
    root = p-U*S*.05+leap*(U*(.25+1.5*s2)+T*(1.2*s1-.2)+C*(s2-.5))*S;
    float keel = sign(position.z), side = abs(position.z) < 1.5 ? 1. : -1.;
    sideNow = side;
    float u = position.x, v = position.y, e = .004; // z: which face, 1 or 2 the side of the keel
    vec3 x = blade(vec2(u,v),keel), dx = blade(vec2(min(.985,max(.02,u))+e,v*.98),keel)-blade(vec2(min(.985,max(.02,u))-e,v*.98),keel);
    float uu = clamp(u,.03,.97);
    vec3 dy = blade(vec2(uu,side),keel)-blade(vec2(uu,0.),keel);
    vN = normalize(cross(dy,dx))*side*keel*-1.;
    vPos = x;
    vAlong = normalize(dx);
    vQ = vec4(u,v,wide(u,side),side); // across: 0 on the keel, 1 on either edge
    float lit = arm(a,t,1.)*smoothstep(-5.6,-3.4,t)*smoothstep(-.7,-1.9,t)*uArm.w, all = pow(arm(a,t,5.),7.);
    vec2 g = (vec2(t)-uGlint.xz)/.16;
    float wave = exp(-pow2((t-uOpen.x+.5)/.9))*step(uSnap.w,.9);
    // Whatever fills the frame keeps a steady, lower light: the music may only light what is small in the picture.
    float small = 1.-smoothstep(.45,1.5,L/max(.05,distance(p,uEye))/uTan.y);
    vI = vec4(s1,s2,lit*mix(.45,1.,small)+small*(.7*wave+.3*crest*smoothstep(-6.,-3.,t)*smoothstep(.35,-.6,t)+.2*family*uSnap.y)+mix(.35,1.,small)*uOpen.w*all*smoothstep(-7.,-2.,t),max(lamp(p.z),.75*lit*smoothstep(-5.5,-3.4,t))*mix(.6,1.,small));
    vJ = vec4(L,lift,flat_,small*dot(exp(-g*g),uGlint.yw)*max(arm(a,t,1.),.5*all*min(1.,uOpen.w)));
    gl_Position = lens(x);
}
