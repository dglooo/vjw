// МНОГОРУКОСТЬ · the picture of the camera, split into him and the wall behind him. Their small mips know what colour each of them has around a place.
precision highp float;
uniform sampler2D uImage, uMask;
uniform vec2 uRes;
layout(location=0) out vec4 him;
layout(location=1) out vec4 wall;
void main() {
    vec2 uv = gl_FragCoord.xy/uRes, e = .25/uRes;
    float m = 0.;
    vec3 c = vec3(0.);
    for (int i=0; i<4; i++) {
        vec2 q = uv+e*vec2(i%2==0 ? -1. : 1.,i<2 ? -1. : 1.);
        m += .25*texture(uMask,q).r;
        c += .25*texture(uImage,q).rgb;
    }
    float in_ = smoothstep(.55,.95,m), out_ = smoothstep(.45,.05,m);
    him = vec4(c*in_,in_);
    wall = vec4(c*out_,out_);
}
