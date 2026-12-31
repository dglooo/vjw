precision highp float;
// The iris: colour, and how far out of focus (above 0 in front of it). A far blur never bleeds onto what is nearer.
uniform sampler2D uWorld;
uniform vec2 uRes;
uniform vec3 uFocus;
out vec4 frag;
void main() {
    vec2 uv = gl_FragCoord.xy/uRes, px = 1./uRes;
    vec4 c = textureLod(uWorld,uv,0.);
    float own = c.a*.5, total = 1., spill = 0., limit = uFocus.z*.5, turn = 6.283*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
    vec3 light = c.rgb;
    for (int i=0; i<32; i++) {
        float r = limit*sqrt((float(i)+.5)/32.), a = turn+float(i)*2.39996;
        vec4 s = textureLod(uWorld,uv+r*px*vec2(cos(a),sin(a)),0.);
        float b = s.a*.5, size = abs(b);
        if (s.a < c.a-.3) size = min(size,abs(own)*1.6);
        float w = smoothstep(r-1.,r+1.,size);
        light += min(s.rgb,vec3(2.5))*w;
        total += w;
        spill += w*step(1.,b);
    }
    frag = vec4(light/total,max(smoothstep(.45,1.6,abs(own)),min(1.,spill*.12)));
}
