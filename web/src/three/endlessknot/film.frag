#version 300 es
// БЕСКОНЕЧНЫЙ УЗЕЛ · the print. True black, one hot colour; the exposure never moves.
precision highp float;
uniform sampler2D uImage;
uniform vec2 uRes;
uniform float uFrame, uGrain, uFlip;
out vec4 outColor;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main() {
    vec2 at = gl_FragCoord.xy/uRes-.5, uv = .5+at*vec2(uFlip,1.);
    vec3 c = max(texture(uImage,uv).rgb,0.);
    float peak = max(c.r,max(c.g,c.b)), l = 1.-exp(-1.55*peak);
    c *= l/max(peak,1e-4);
    c.g = max(c.g,l*.95*smoothstep(2.4,6.5,peak)); // the packet burns out through yellow to white
    c.b = max(c.b,l*.90*smoothstep(3.6,10.,peak));
    c = pow(c,vec3(.90,.98,1.02));
    c *= 1.-.25*smoothstep(.5,.95,length(at*vec2(1.05,.95)));
    c += uGrain*(hash(gl_FragCoord.xy+vec2(uFrame*7.13,uFrame*3.7))-.5)*(.004+.05*sqrt(max(c.r,0.))*(1.-.6*c.r)*(1.-.9*c.g));
    outColor = vec4(max(c-.004,0.),1.);
}
