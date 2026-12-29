// Half-size gather over the iris. A near blur spills over sharp edges, a far one never bleeds onto the subject.
precision highp float;
uniform sampler2D uHazed;
uniform vec2 uRes; // of this target
uniform vec3 uFocus;
out vec4 frag;
void main() {
    vec2 uv = gl_FragCoord.xy/uRes, px = 1./uRes;
    vec3 c = textureLod(uHazed,uv,0.).rgb;
    float own = abs(c.g)*.5, light = c.r, total = 1., spill = 0., limit = uFocus.z*.5;
    float turn = 6.283*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
    for (int i=0; i<52; i++) {
        float r = limit*sqrt((float(i)+.5)/52.), a = turn+float(i)*2.39996;
        vec3 s = textureLod(uHazed,uv+r*px*vec2(cos(a),sin(a)),0.).rgb;
        float size = abs(s.g)*.5;
        if (s.b>c.b+.02*c.b) size = min(size,own*1.6);
        float m = smoothstep(r-1.,r+1.,size);
        light += m > 0. ? s.r*m*(1.+.9*s.r) : 0.;
        total += m*(1.+.9*s.r);
        spill += m*step(s.g,-1.);
    }
    frag = vec4(light/total,max(smoothstep(.45,1.5,own),min(1.,spill*.09)),c.b,1.);
}
