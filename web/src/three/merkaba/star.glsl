// МЕРКАБА · what every material knows: the two bodies, the four pieces, the seam, and the dark studio round them.
precision highp float;
precision highp sampler3D;
uniform vec4 uFace[4], uWall[12];
uniform mat3 uBody[2], uTurn[4]; // local to star; star to world, piece by piece: rock above and below the seam, glass above and below
uniform vec3 uShift[4], uCut, uAlong, uEye, uKey;
uniform mat4 uView;
uniform float uTime, uHot, uGap, uWater, uSide, uPart;
uniform sampler3D uNoise;
uniform sampler2D uSkin, uVein;
const vec3 COBALT = vec3(.01,.17,1.), ICE = vec3(.62,.82,1.);
/** One bad pixel would run through the whole bloom. */
vec3 sane(vec3 c) { return any(isnan(c)) || any(isinf(c)) ? vec3(0.) : clamp(c,0.,24.); }
float jag(vec3 q) {
    vec4 a = texture(uNoise,q*.21+.13), b = texture(uNoise,q*.83+.4);
    return (a.x+a.y-1.)*.09+(b.x-.5)*.06;
}
float seam(vec3 q) { return dot(q,uCut)-jag(q); }
bool clip(vec4 f, vec3 o, vec3 d, inout float a, inout float b, inout vec3 n) {
    float v = dot(f.xyz,d), h = f.w-dot(f.xyz,o), t = h/(abs(v) < 1e-5 ? 1e-5 : v);
    if (v < 0.) { if (t > a) { a = t; n = f.xyz; } } else b = min(b,t);
    return a < b;
}
/** The nearest beam of a frame along a ray in its own space, or 1e3. */
float beams(vec3 o, vec3 d, vec4 cut, out vec3 n) {
    float a = -1e3, b = 1e3, best = 1e3;
    vec3 m = vec3(0.,1.,0.);
    n = m;
    if (!clip(cut,o,d,a,b,m)) return best;
    for (int i=0; i<4; i++) if (!clip(uFace[i],o,d,a,b,m)) return best;
    for (int i=0; i<6; i++) {
        float x = a, y = b; vec3 k = m;
        if (clip(uWall[2*i],o,d,x,y,k) && clip(uWall[2*i+1],o,d,x,y,k) && x > .03 && x < best) { best = x; n = k; }
    }
    return best;
}
/** The rock along a ray in the world. */
float rocks(vec3 o, vec3 d, out vec3 n) {
    float best = 1e3;
    n = vec3(0.,1.,0.);
    for (int i=0; i<2; i++) {
        mat3 back = transpose(uTurn[i]*uBody[0]);
        vec3 m; vec3 c = transpose(uBody[0])*uCut;
        float t = beams(back*(o-uShift[i]),back*d,vec4(i == 0 ? -c : c,0.),m);
        if (t < best) { best = t; n = uTurn[i]*(uBody[0]*m); }
    }
    return best;
}
/** Black, with a few hard lamps: a tall ice window, two cobalt blades behind, the glow on the horizon. */
vec3 studio(vec3 d) {
    vec2 k = vec2(dot(d,normalize(cross(vec3(0.,1.,0.),uKey))),d.y-uKey.y);
    float front = smoothstep(.0,.3,dot(d,uKey)), pane = front*smoothstep(.34,.3,abs(k.x))*smoothstep(.3,.26,abs(k.y))*smoothstep(.012,.03,abs(k.x+.06));
    vec3 c = ICE*3.4*pane*(.25+.75*smoothstep(-.3,.28,k.y+.4*k.x));
    float a = atan(d.x,-d.z);
    c += mix(COBALT,ICE,.35)*3.*smoothstep(.09,.05,abs(a-.95))*smoothstep(-.35,-.1,d.y)*smoothstep(.85,.5,d.y);
    c += mix(COBALT,ICE,.2)*2.6*smoothstep(.13,.07,abs(a+1.25))*smoothstep(-.5,-.2,d.y)*smoothstep(.7,.4,d.y);
    c += COBALT*(.9*exp(-abs(d.y)*11.)+.03);
    return c;
}
