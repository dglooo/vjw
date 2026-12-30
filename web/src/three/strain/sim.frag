// НАТЯЖЕНИЕ · every thread is a loaded cord: masses that only pull, never push. One small step of time.
precision highp float;
precision highp int;
precision highp sampler2D;
uniform sampler2D uPos, uVel, uRow;
uniform vec4 uTear[MANY]; // of a bundle: torn before, torn now, how slack, how much the air holds it
uniform vec4 uHit[MANY]; // a blow: speed, where, how wide, waves
uniform vec3 uPush[MANY];
uniform vec4 uTwang; // three single threads, speed
uniform float uStep, uFresh, uFirst, uFall, uDrag;
layout(location=0) out vec4 outPos;
layout(location=1) out vec4 outVel;
const float PULL = 90000., INNER = 46., SWAY = 9., STIFF = 1500.; // stretch dies at once, a wave lives for a moment
void main() {
    ivec2 at = ivec2(gl_FragCoord.xy);
    int i = at.x;
    vec4 a = texelFetch(uRow,ivec2(0,at.y),0), b = texelFetch(uRow,ivec2(1,at.y),0), c = texelFetch(uRow,ivec2(2,at.y),0);
    vec3 from = hook(a.x,a.y), to = hook(a.z,a.w);
    float s = float(i)/float(N-1);
    if (uFresh > .5) {
        outPos = vec4(mix(from,to,s),0.);
        outVel = vec4(0.);
        return;
    }
    vec3 p = texelFetch(uPos,at,0).xyz;
    vec4 was = texelFetch(uVel,at,0);
    if (i == 0 || i == N-1) {
        vec3 end = i == 0 ? from : to;
        outPos = vec4(end,0.);
        outVel = vec4(clamp((end-p)/uStep,-3.,3.),was.w);
        return;
    }
    vec3 v = was.xyz, f = vec3(0.,-uFall,0.);
    int k = int(c.x), cut = int(b.y*float(N-1));
    vec4 tear = uTear[k];
    bool torn = b.z < tear.y;
    float slack = smoothstep(0.,.3,tear.z*1.3-b.z*.95), rest = b.x*(1.+.13*slack)/float(N-1), load = 0.;
    vec3 near[2];
    for (int d = 0; d < 2; d++) {
        int j = i+2*d-1;
        near[d] = p;
        bool gap = d == 1 ? i == cut : i == cut+1;
        if (torn && gap) continue;
        vec3 q = texelFetch(uPos,ivec2(j,at.y),0).xyz-p;
        float l = max(length(q),1e-5), over = max(l-rest,0.);
        near[d] = p+q;
        load = max(load,over/rest);
        // Two loose ends find each other slowly.
        f += q/l*PULL*min(over,gap && l > 2.*rest ? .035*rest : .5*rest);
        vec3 other = texelFetch(uVel,ivec2(j,at.y),0).xyz-v;
        f += torn ? other*INNER : other*SWAY+q/l*dot(other,q/l)*INNER;
    }
    f += (near[0]+near[1]-2.*p)*STIFF;
    v += f*uStep;
    if (uFirst > .5) {
        vec4 h = dice(b.w*917.+3.);
        vec4 hit = uHit[k];
        if (hit.x != 0.) {
            float x = s-hit.y;
            v += uPush[k]*hit.x*(.75+.5*h.x)*exp(-x*x/(hit.z*hit.z))*cos(6.283*hit.w*x+1.3*sin(a.y))*sin(3.1416*s);
        }
        if (torn && b.z >= tear.x) { // it lets go: both ends fly, some of them at the lens
            float e = float(i)-float(cut)-.5;
            // Neighbours go together, a tuft at a time, so it is a whip and not a mist.
            vec4 g = dice(c.w*1.9+float(k)*7.+(e < 0. ? 0. : 51.));
            vec3 eye = normalize(uEyeAt-p), wild = mix(g.xyz*2.-1.,h.xyz*2.-1.,.13);
            // The harder it was pulled, the harder it goes.
            if (tear.y-tear.x > .41 && c.z < .015) { // half a bundle or all of it: back to the rings, and the long ends come round like whips
                vec3 home = near[e < 0. ? 0 : 1]-p;
                float lever = e < 0. ? s : 1.-s;
                v += normalize(home+1e-6)*(5.+7.*g.y)*(1.-2.*min(was.w,.4))+normalize(eye*(.2+g.w)+(g.xyz*2.-1.)*.9)*26.*lever*lever*lever;
            }
            v += (c.z > .015 ? .42 : .75+3.4*min(was.w,.4))*((wild*6.+eye*11.*g.w*g.w)*exp(-e*e/26.)+cross(wild,eye)*5.*sin(s*15.+g.x*6.283)*exp(-e*e/110.));
        }
        vec3 twang = abs(float(at.y)-uTwang.xyz);
        if (min(min(twang.x,twang.y),twang.z) < 1.5) v += normalize(h.xyz-.5)*uTwang.w*sin(3.1416*s)*sin(9.42*s+h.w);
    }
    v *= exp(-uStep*(uDrag+(torn ? 0. : tear.w)));
    float fast = length(v);
    v *= min(1.,38./max(fast,.001));
    outPos = vec4(p+v*uStep,0.);
    outVel = vec4(v,mix(was.w,load,.2));
}
