// Half size: a gather over the iris. A near blur spills over sharp edges, a far one never bleeds onto the subject.
precision highp float;
uniform sampler2D uPlate, uDeep;
uniform vec2 uHalf;
uniform float uLimit;
out vec4 frag;
void main() {
    vec2 uv = gl_FragCoord.xy/uHalf, px = 1./uHalf;
    vec4 c = textureLod(uPlate,uv,0.);
    float own = c.a*.5, z = textureLod(uDeep,uv,0.).a, total = 1., spill = 0., limit = uLimit*.5, turn = 6.283*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
    vec3 light = min(c.rgb,vec3(3.));
    for (int i=0; i<36; i++) {
        float r = limit*sqrt((float(i)+.5)/36.), a = turn+float(i)*2.39996;
        vec2 q = uv+r*px*vec2(cos(a),sin(a));
        vec4 s = textureLod(uPlate,q,0.);
        float b = s.a*.5, size = abs(b);
        if (textureLod(uDeep,q,0.).a > z*1.02) size = min(size,abs(own)*1.6);
        float w = smoothstep(r-1.,r+1.,size);
        light += min(s.rgb,vec3(3.))*w;
        total += w;
        spill += w*step(1.,b);
    }
    frag = vec4(light/total,max(smoothstep(.45,1.5,abs(own)),min(1.,spill*.12)));
}
