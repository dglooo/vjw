// РАЗРЯД · one filing. It hangs on a field line, points along it, and turns over when the poles are swapped.
precision highp float;
precision highp int;
uniform sampler2D uLines;
uniform vec2 uRes;
uniform float uRope, uFlow, uGrip, uGain, uTurn, uTremble, uTick, uHat, uLoose, uCorona, uThread;
uniform vec3 uShock; // age of the blow, its strength, how much of the cloud it has thrown away
flat out vec4 vTint;
flat out vec4 vBody; // direction, half length, half width
flat out vec2 vSoft; // half the sprite, softness
uvec4 pcg(uvec4 v) {
    v = v*1664525u+1013904223u;
    v += v.yzxy*v.wxyz; v ^= v>>16u; v += v.yzxy*v.wxyz;
    return v;
}
vec4 dice(uint a, uint b) { return vec4(pcg(uvec4(a,b,a^b,a+7u*b))>>8)/16777216.; }
vec4 at(int line, int k) { return texelFetch(uLines,ivec2(line,k),0); }
void main() {
    uint id = uint(gl_VertexID);
    vec4 r = dice(id,3u), q = dice(id,11u), o = dice(id,29u);
    // Most of the iron sits in a few strong chains, the rest hangs loose between them.
    bool chain = o.w < .6;
    int line = chain ? int(id%uint(LINES/5))*5 : int(id%uint(LINES));
    // On a hat a few grains jump to the next line, each with a spark.
    bool jump = (id/uint(LINES)*7u+uint(uTick)*13u+id)%1021u == 0u;
    if (jump) line = (line+2)%LINES;
    // Some chains are thick, some thin, some break off half way.
    vec4 e = dice(uint(line),71u);
    float s = r.x < .24 ? pow(r.y,1.4)*.3 : fract(r.y+uFlow*(.4+.8*q.x)), k = s*float(STEPS-2);
    vec4 a = at(line,int(k)), b = at(line,int(k)+1);
    if (b.w <= 0.) { k *= .16; s *= .16; a = at(line,int(k)); b = at(line,int(k)+1); }
    vec3 p = mix(a.xyz,b.xyz,fract(k)), T = normalize(b.xyz-a.xyz+1e-6);
    vec3 side = normalize(cross(T,q.yzw-.5)), over = cross(T,side);
    float far = abs(a.w), ends = smoothstep(0.,.03,s)*smoothstep(1.,.94,s)*(chain ? smoothstep(-.1,.1,.35+e.y-s)*(.25+.75*e.z) : 1.);
    // Tufts at the metal, strings in the air, and loose dust between them.
    float stray = chain ? 0. : (.05+.4*q.x*far)*(1.-.88*uRope), wide = mix(.02,.0035,smoothstep(0.,.14,far))*(.5+.6*far)*mix(3.4,.8,uGrip)+stray*mix(1.25,.7,uGrip);
    float angle = 6.28319*r.w, out_ = wide*sqrt(q.w);
    p += (side*cos(angle)+over*sin(angle))*out_;
    p += uTremble*.0021*sin(vec3(91.,83.,97.)*float(id&1023u)+uFlow*vec3(1300.,1170.,1420.)*(.6+q.x));
    // The blow: a ring runs out from the channel and takes the grains with it.
    float heat = 0., glow = 0., near = 9.;
    vec3 lit = vec3(0.), wind = vec3(0.);
    for (int i=0; i<8; i++) {
        vec3 to = p-nearest(p,i);
        float d2 = dot(to,to), w = uLamp[2*i].w;
        lit += w*to/(d2*d2+.0004)*sqrt(d2);
        glow += w/(d2+.012);
        heat = max(heat,w*8.*exp(-d2*260.));
        near = min(near,d2);
        float d = sqrt(d2), front = d-2.6*uShock.x;
        wind += w*to/(d+.03)*(exp(-front*front*22.)*.4+.32*exp(-d*2.2)*(1.-exp(-uShock.x*9.)));
    }
    p += wind*uShock.y*(.4+1.2*q.y);
    p += uLoose*((o.xyz-.5)*.5+vec3(0.,-.55-.7*q.x,0.)*uLoose);
    // Over it goes, head to tail, and it never lies quite true.
    float turn = 3.14159*uTurn*(q.x < .5 ? 1. : -1.)+(q.z-.5)*mix(1.5,.35,uGrip)+uLoose*9.*(q.y-.5);
    T = normalize(T*cos(turn)+over*sin(turn));
    vec3 v = seen(p), eye = normalize(uEyeAt-p);
    float long_ = (.0012+.0078*pow(q.y,12.))*(r.x < .24 ? 1.5 : 1.), px = uRes.y*.5/(uTan.y*max(v.z,.02));
    vec3 tip = seen(p+T*long_);
    vec2 way = onto(tip)*uTan-onto(v)*uTan;
    // A sprite holds no more than this: 128 pixels to its edge.
    float len = min(length(way)*.5*uRes.y/uTan.y,40.), coc = min(blur(v.z),64.), thin = long_*(.11+.2*q.w*q.w)*px, hw = max(thin,.5), hl = max(len,hw), soft = .8+.25*coc;
    // Light on metal: a filing is a tiny cylinder with one flat, polished side.
    vec3 flat_ = normalize(side*cos(angle*3.)+cross(T,side)*sin(angle*3.)), h = normalize(uKey.xyz+eye);
    float brush = pow(max(0.,1.-dot(T,h)*dot(T,h)),40.), glint = pow(abs(dot(flat_,h)),60.);
    vec3 L = normalize(-lit+1e-5), hb = normalize(L+eye);
    float brushB = pow(max(0.,1.-dot(T,hb)*dot(T,hb)),14.), glintB = pow(abs(dot(flat_,hb)),24.);
    vec3 metal = q.z < .42 ? vec3(1.,.56,.34) : vec3(.8,.84,.92);
    // At the root of a tuft they stand in each other's shade.
    vec3 c = metal*uKey.w*uGain*mix(.3,1.,smoothstep(0.,.16,far))*(.08+1.3*brush+9.*glint)*(1.-.5*uRope)*vec3(.86,.93,1.);
    c += metal*uBolt*glow*(.016+.22*brushB+2.1*glintB)*mix(vec3(.8,.62,1.),vec3(1.),.5);
    // What stood close to the channel is white-hot, flies with the ring, and cools on the way.
    c += ember(uBolt*heat*(.7+.9*q.x)+uShock.z*exp(-near*24.-uShock.x*(.7+q.x))*step(.55,q.z)*1.1)*2.;
    c += VIOLET*uCorona*exp(-far*7.)*(.05+.5*glint);
    c += VIOLET*uThread*exp(-dot(p.yz,p.yz)*45.)*(.12+2.4*glintB);
    if (jump) c += vec3(1.2,.8,1.9)*uHat*7.;
    float share = min(1.,thin*6.)*clamp((hl+hw)*2.*hw/((hl+coc)*(hw+coc)*3.),0.,1.), a_ = share*ends*open(p,uA)*open(p,uB)*(far < .12 ? 1. : 1.-.85*max(face(p,uA),face(p,uB)))*smoothstep(.04,.12,v.z)*exp(-.12*max(0.,v.z-uFocus.x-1.));
    vTint = vec4(c,.9)*a_;
    vBody = vec4(way/max(length(way),1e-6),hl+coc,hw+coc);
    vSoft = vec2(hl+coc+soft+1.,soft);
    gl_Position = v.z < .03 || a_ < .004 ? vec4(2.,2.,2.,1.) : vec4(onto(v),0.,1.);
    gl_PointSize = 2.*vSoft.x;
}
