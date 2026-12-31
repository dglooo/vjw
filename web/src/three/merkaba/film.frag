#version 300 es
// МЕРКАБА · the print: ink black, cobalt, ice white. The exposure never moves.
precision highp float;
uniform sampler2D uImage;
uniform vec2 uRes;
uniform float uFrame, uGrain, uFlip;
out vec4 outColor;
float hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx)*.1031);
    q += dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
}
void main() {
    vec2 uv = gl_FragCoord.xy/uRes;
    if (uFlip < 0.) uv.x = 1.-uv.x;
    vec3 c = max(texture(uImage,uv).rgb,0.);
    // Too much cobalt runs over into ice, as on film: it never clips to a flat blue.
    float over = max(c.b-1.,0.);
    c += vec3(.28,.5,0.)*over*.55;
    c = 1.-exp(-c*1.55);
    c = pow(c,vec3(.8));
    c = max(c-.012,0.)/.988;
    float l = dot(c,vec3(.3,.5,.2));
    c += uGrain*(hash(gl_FragCoord.xy+uFrame*vec2(7.13,3.71))-.5)*(.008+.05*sqrt(l)*(1.-l));
    outColor = vec4(c,1.);
}
