// Half-size gather over the iris. A near blur spills over sharp edges, a far one never bleeds onto the subject.
precision highp float;
uniform sampler2D uWorld; // silver, ember, signed blur (> 0 in front of the focus), 1/z
uniform vec2 uRes;
uniform vec3 uFocus;
out vec4 frag;
void main() {
    vec2 uv = gl_FragCoord.xy/uRes, px = 1./uRes;
    vec4 c = textureLod(uWorld,uv,0.);
    float own = c.z*.5, total = 1., spill = 0., limit = uFocus.z*.5, turn = 6.283*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
    vec2 light = c.xy;
    for (int i=0; i<44; i++) {
        float r = limit*sqrt((float(i)+.5)/44.), a = turn+float(i)*2.39996;
        vec4 s = textureLod(uWorld,uv+r*px*vec2(cos(a),sin(a)),0.);
        s.xy = min(s.xy,vec2(1.2,1.6)); // one glint must not open like an eye
        float b = s.z*.5, size = abs(b);
        if (s.w < c.w*.98) size = min(size,abs(own)*1.6);
        float w = smoothstep(r-1.,r+1.,size);
        light += s.xy*w;
        total += w;
        spill += w*step(1.,b);
    }
    frag = vec4(light/total,max(smoothstep(.45,1.5,abs(own)),min(1.,spill*.1)),1.);
}
