uniform sampler2D uNoise;
uniform float uSim, uCurl, uBass, uTaut, uSweep;
uniform vec4 uKicks;
const float END = 10.8;
float randAt(vec2 st) { return textureLod(uNoise,st/256.,0.).r-.5; }

// A road coordinate runs continuously from the paving behind the camera up to the broken face.
// Beyond the bend the remaining macadam flies along its tangent.
vec3 deck(float x, float s, float depth) {
    float end = smoothstep(END-.58,END,s);
    float edge = .086*randAt(vec2(x*39.,depth*27.))+randAt(vec2(x*4.,22.))*.23+randAt(vec2(x*16.,35.))*.11+randAt(vec2(x*60.,7.))*.06;
    float side = smoothstep(2.85,3.35,abs(x+.58));
    x += side*(randAt(vec2(s*4.,90.))*.15+randAt(vec2(s*43.,24.))*.083);
    float sweep = uSweep*(.22*sin(x*1.17+uSim*1.7)+.08*x);
    float base = .54;
    float tip = 3.56 + .09*(uBass-.45) + .021*sin(uSim*2.4) + sweep*.3;
    float theta = max(0.,s-base)*tip/(END-base);
    float a = min(theta,tip*uCurl);
    float rx = 4.42 + .13*sin(.77*x+1.2*uSim) - .57*(uBass-.45);
    float ry = 1.36 + .028*cos(1.4*x+1.6*uSim) - .1*(uBass-.45) + sweep*.42;
    float lengthwise = max(0.,theta-a)*(END-base)/tip + end*edge;
    float z = min(base,s) + rx*sin(a) + lengthwise*cos(a);
    float arc = smoothstep(1.45,3.38,a);
    z += arc*(.79-.112*x+.06*x*x-.24*min(0.,x+1.));
    float crown = arc * smoothstep(.2,2.72,-x);
    x += 1.04*arc + .388*(s-2.83)*(1.-smoothstep(1.9,4.,s));
    float y = .75*crown + ry*(1.-cos(a)) + lengthwise*sin(a) + arc*(.08+.085*x) - smoothstep(2.82,3.7,a)*(.402-.056*x);

    vec4 d = (s-.54-x*.19) - uKicks*8.6;
    vec4 wave = exp(-d*d*6.)*(1.-smoothstep(.3,.82,uKicks));
    float h = dot(wave,vec4(.21+.29*uBass));
    h += (.022+.07*uBass)*sin(4.2*s-7.*uSim+.65*x);
    h *= smoothstep(.59,1.06,s)*(1.-.93*uTaut)*(1.-.926*uCurl);
    h += (randAt(vec2(s,x)*8.)*.012+randAt(vec2(s,x)*35.)*.011)*(1.+end*5.+side*3.);
    h -= depth*(1.+.26*randAt(vec2(s,x)*12.)+.29*randAt(vec2(x,s)*37.));
    return vec3(x,y+cos(a)*h,z-sin(a)*h);
}
