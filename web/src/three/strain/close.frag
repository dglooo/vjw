// НАТЯЖЕНИЕ · the ring at the lens, far out of focus: one disc of light for every point of it.
precision highp float;
uniform sampler2D uClose;
uniform vec2 uRes;
uniform float uWide;
layout(location=0) out vec4 outColor;
void main() {
    vec2 uv = gl_FragCoord.xy/uRes;
    vec4 sum = vec4(0.);
    for (float i = .5; i < 56.; i++) sum += texture(uClose,uv+vec2(cos(i*2.39996323),sin(i*2.39996323))*sqrt(i/56.)*uWide/uRes.y*vec2(uRes.y/uRes.x,1.));
    outColor = sum/56.;
}
