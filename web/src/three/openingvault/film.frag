#version 300 es
// СВОД · the print: true black, verdigris, frosted jade; only the light itself goes white.
precision highp float;
uniform sampler2D uImage;
uniform vec2 uRes;
uniform float uFrame, uGrain;
out vec4 outColor;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main() {
    vec2 uv = gl_FragCoord.xy/uRes, at = uv-.5;
    vec3 c = max(vec3(0.),texture(uImage,uv).rgb);
    float l = max(c.r,max(c.g,c.b));
    // strong light bleaches towards frosted white, weak light keeps its colour
    c = mix(c,vec3(l),.72*smoothstep(.9,5.,l));
    c = 1.-exp(-2.3*c);
    c = pow(c,vec3(.74));
    c = mix(vec3(dot(c,vec3(.3,.5,.2))),c,.8+.2*smoothstep(.1,.6,l)); // the stone itself is nearly grey
    c = mix(c,c*c*(3.-2.*c),.8)*(1.-.3*smoothstep(.45,.95,length(at*vec2(1.05,.95))));
    float n = hash(gl_FragCoord.xy+vec2(hash(vec2(uFrame,3.)),hash(vec2(uFrame,7.)))*917.)-.5;
    c += uGrain*n*(.008+.05*sqrt(l)*(1.-.8*clamp(l,0.,1.)));
    outColor = vec4(c,1.);
}
