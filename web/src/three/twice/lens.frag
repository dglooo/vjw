// Half-size gather over the iris, two lights at once. A near blur spills over sharp edges, a far one never bleeds onto the subject.
precision highp float;
uniform sampler2D uWorld;
uniform vec2 uRes;
uniform vec3 uFocus; // distance, gain in pixels, limit
out vec4 frag;
float nearness(vec4 s) { float l = s.x+s.y; return mix(s.a,l > 1e-4 ? s.z/l : s.a,smoothstep(.004,.03,l)); }
float blur(float inv) { return clamp(uFocus.y*(uFocus.x*inv-1.),-uFocus.z,uFocus.z)*.5; } // > 0 in front of the focus
void main() {
    vec2 uv = gl_FragCoord.xy/uRes, px = 1./uRes;
    vec4 c = textureLod(uWorld,uv,0.);
    float ci = nearness(c), own = blur(ci), total = 1., spill = 0., limit = uFocus.z*.5;
    vec2 light = c.xy;
    float turn = 6.283*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
    for (int i=0; i<56; i++) {
        float r = limit*sqrt((float(i)+.5)/56.), a = turn+float(i)*2.39996;
        vec4 s = textureLod(uWorld,uv+r*px*vec2(cos(a),sin(a)),0.);
        s.xy = min(s.xy,5.); // one hot drop must not print the pattern of the gather
        float si = nearness(s), b = blur(si), size = abs(b);
        if (si < ci*.98) size = min(size,abs(own)*1.6);
        float m = smoothstep(r-1.,r+1.,size), w = m*(1.+.9*min(4.,s.x+s.y));
        light += m > 0. ? s.xy*w : vec2(0.);
        total += w;
        spill += m*step(1.,b);
    }
    frag = vec4(light/total,max(smoothstep(.45,1.5,abs(own)),min(1.,spill*.09)),1.);
}
