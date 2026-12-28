#version 300 es
precision highp float;
uniform sampler2D uImage;
uniform vec2 uRes;
out vec4 outColor;

void main() {
    vec2 uv = gl_FragCoord.xy/uRes;
    vec4 shot = texture(uImage,uv);
    vec3 c = shot.rgb;
    // Alpha carries the circle of confusion in pixels at reference height.
    if (shot.a > .33) {
        vec2 radius = shot.a*uRes.y/(940.*uRes);
        vec2 p = vec2(1.,0.);
        for (int i=0; i<8; i++) {
            c += texture(uImage,uv+radius*p).rgb;
            p = mat2(-.7374,.6755,-.6755,-.7374)*p;
        }
        c /= 9.;
    }
    c = min(c,.69)+.31*(1.-exp(-max(vec3(0.),c-.69)/.31));
    outColor = vec4(c,1.);
}
