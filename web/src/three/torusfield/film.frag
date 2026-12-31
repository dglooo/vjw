#version 300 es
// ТОР · the print. The curve keeps every crossing a colour: it turns pale only where dozens of lines meet.
precision highp float;
uniform sampler2D uImage;
uniform vec2 uRes;
uniform float uFrame, uGrain, uFlip;
out vec4 outColor;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main() {
    vec2 uv = gl_FragCoord.xy/uRes;
    if (uFlip < 0.) uv.x = 1.-uv.x;
    vec3 c = max(vec3(0.),texture(uImage,uv).rgb);
    float m = max(c.r,max(c.g,c.b))+1e-5, t = 1.-exp(-1.55*m);
    c = mix(c/m*t,vec3(t),.55*smoothstep(2.2,13.,m));
    c = pow(c,vec3(.86));
    c *= 1.-.22*smoothstep(.45,1.,length((uv-.5)*vec2(1.1,1.)));
    c += (hash(gl_FragCoord.xy+uFrame*7.1)-.5)*uGrain*.035*sqrt(t);
    outColor = vec4(c,1.);
}
