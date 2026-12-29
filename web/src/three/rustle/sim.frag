// ШОРОХ · one step of the leaves. Position and spin, velocity and looseness, the skin's normal and the station.
precision highp float;
precision highp int;
layout(location=0) out vec4 oPos;
layout(location=1) out vec4 oVel;
layout(location=2) out vec4 oNrm;
uniform highp sampler2D uPos, uVel, uNrm, uSeat;
uniform vec4 uA[LIMBS], uB[LIMBS], uX[LIMBS];
uniform ivec2 uGrid;
uniform int uForm;
uniform float uStep, uSim, uLoose, uFloor, uBurst, uReset, uSwell, uSeed, uRip;

vec4 hash4(float i) {
    vec4 h = fract(i*vec4(.1031,.11369,.13787,.1099));
    h += dot(h,h.wzxy+19.19);
    return fract((h.xyzw+h.zwxy)*h.ywzx);
}
// Arnold–Beltrami–Childress flow: free of divergence, so a cloud shears into sheets and never into a ball.
vec3 stream(vec3 p) {
    return vec3(sin(p.z)+.8*cos(p.y),.8*sin(p.x)+.9*cos(p.z),.9*sin(p.y)+cos(p.x));
}
void seat(vec4 s, out vec3 p, out vec3 n, out float girth) {
    int j = int(s.x+.5);
    vec3 a = uA[j].xyz, d = uB[j].xyz-a;
    float len = max(length(d),1e-4), u = s.y;
    vec3 t = d/len, x = normalize(uX[j].xyz-t*dot(uX[j].xyz,t)+1e-5), y = cross(t,x);
    float r = mix(uA[j].w,uB[j].w,clamp(u,0.,1.)), over = u<0. ? u : max(0.,u-1.);
    r *= 1.+uSwell*(.5+.5*sin(5.*(a.y+d.y*u)-uSim*1.7));
    float cap = clamp(over*len/max(r,.001),-1.,1.), k = sqrt(1.-cap*cap);
    float c = cos(s.z), w = sin(s.z), flat_ = uX[j].w;
    girth = r*k*s.w;
    p = a+d*u+(x*c+y*w*flat_)*girth;
    n = normalize((x*c*flat_+y*w)*k+t*cap+1e-5);
}

void main() {
    ivec2 at = ivec2(gl_FragCoord.xy);
    vec4 h = hash4(float(at.y*uGrid.x+at.x)+1.);
    vec4 P = texelFetch(uPos,at,0), V = texelFetch(uVel,at,0), N = texelFetch(uNrm,at,0);
    vec3 p = P.xyz, v = V.xyz, T, n;
    float girth;
    seat(texelFetch(uSeat,at+ivec2(0,uForm*uGrid.y),0),T,n,girth);
    float station = T.y+.35*T.x;

    // The body does not dissolve evenly. It is torn off in pieces, along a slow swell through its volume.
    float part = .5+.5*sin(dot(T,vec3(2.9,1.7,3.3))+uSeed);
    float torn = max(smoothstep(part-.28,part+.28,uLoose*1.5-.24),step(.945,h.w));
    // It is never whole: the light comes through rips that creep over it.
    vec3 w = stream(T*4.6+uSeed*1.7+.14*uSim)+.55*stream(T.yzx*9.1-uSeed);
    torn = max(torn,smoothstep(uRip,uRip+.35,w.x*.6+w.y*.4+.5*(h.x-.5)));
    vec3 wander = stream(T*1.7+uSeed+.09*uSim)*.27+stream(T*4.3-uSeed-.12*uSim)*.09;
    T += torn*(wander*(.35+1.15*h.x)+n*.46*h.y*h.y-vec3(0.,.24*h.z*h.x,0.))+(1.-torn)*.022*wander;
    // Foliage, not skin: tufts stand up, some leaves hang from the lower side by a thread.
    float tuft = .3*max(0.,w.y)+.95*pow(h.x,7.);
    T += (1.-torn)*(n*(.35*girth+.03)*tuft-vec3(0.,.3*pow(h.z,9.)*max(0.,.4-n.y),0.));

    bool lies = h.z<uFloor;
    vec3 acc;
    float soil = SOIL+.012+.05*h.w*h.w*h.w;
    if (lies) {
        // Dead weight. It slips sideways as it falls and stays where it lands.
        float r = 3.7*sqrt(h.x), a = 6.2832*h.y;
        T = vec3(r*cos(a),soil,r*sin(a));
        n = normalize(vec3(h.y-.5,2.4,h.x-.5));
        torn = p.y>soil+.03 ? 1. : .06;
        float glide = sin(5.1*uSim*(.6+h.x)+40.*h.y);
        acc = vec3(1.9*(T.x-p.x)+1.4*glide,-5.2,1.9*(T.z-p.z)+1.4*cos(4.3*uSim+31.*h.x))-2.7*v;
    } else {
        vec3 to = T-p;
        float k = mix(58.,310.,h.y*h.y)*mix(1.,.34,torn);
        // Leaves arrive in arcs around the line to their seat and overshoot once.
        acc = k*to-1.22*sqrt(k)*v+k*.3*(h.x-.3)*cross(normalize(vec3(.2,1.,.1)+.5*stream(p*.9+uSeed)),to);
        acc += stream(p*1.4+.23*uSim)*(.25+2.6*torn);
        acc.y -= 1.7*torn;
    }
    v += acc*uStep;
    if (uBurst>0.) {
        float near = exp(-2.*max(0.,p.y-SOIL));
        v += uBurst*(vec3(h.x-.5,0.,h.y-.5)*3.4+vec3(0.,(7.5+11.*h.w)*near,0.)+normalize(p+1e-4)*2.2*(1.-near));
    }
    float speed = length(v);
    v *= min(1.,15./max(speed,.001));
    p += v*uStep;
    if (p.y<soil) {
        p.y = soil;
        v *= vec3(.4,0.,.4);
    }
    float spin = P.w+uStep*(h.x-.5)*(1.6+5.*min(speed,5.))*(.12+torn);
    spin *= exp(-uStep*4.*(1.-torn));
    float ease = 1.-exp(-uStep*13.);
    if (uReset>0.) {
        p = T;
        v = vec3(0.);
        spin = 0.;
        ease = 1.;
    }
    oPos = vec4(p,spin);
    oVel = vec4(v,mix(V.w,torn,ease));
    // The length of the normal is the distance from the bone.
    float was = length(N.xyz);
    n = normalize(mix(N.xyz/max(was,1e-4),n,ease)+1e-5);
    oNrm = vec4(n*max(.004,mix(was,girth,ease)),mix(N.w,station,ease));
}
