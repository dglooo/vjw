#version 300 es
// РАЗРЯД · the print: a colour negative that burns out to white in the channel only. Weave and silver as in ШОРОХ.
precision highp float;
uniform sampler2D uImage;
uniform vec2 uRes, uWeave;
uniform float uFrame, uExpose, uGrain;
out vec4 outColor;
float hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx)*.1031);
    q += dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
}
float silver(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
}
void main() {
    float px = uRes.y/1080.;
    vec2 uv = .5+((gl_FragCoord.xy+uWeave*px)/uRes-.5)*.994, at = uv-.5;
    vec3 c = max(vec3(0.),texture(uImage,uv).rgb)*uExpose*(1.-.55*smoothstep(.3,.85,length(at*vec2(1.05,.95))));
    c = 1.-exp(-1.9*c);
    c = c*c*(1.7-.7*c)+.22*c*(1.-c); // toe of a pushed stock
    vec2 cell = gl_FragCoord.xy/(px*1.8)+vec2(hash(vec2(uFrame,3.)),hash(vec2(uFrame,7.)))*917.;
    float g = silver(cell)*.62+silver(cell*2.13+31.)*.38-.5, y = dot(c,vec3(.3,.5,.2));
    outColor = vec4(clamp(c+uGrain*g*(.022+.3*sqrt(y)*(1.-.85*y)),0.,1.),1.);
}
