#version 300 es
// ШОРОХ · the print: halation, exposure, weave, vignette and silver. One channel in, crimson out.
precision highp float;
uniform sampler2D uImage, uPlate; // with the halation of the bloom chain, and without it (mipmapped)
uniform vec2 uRes, uWeave;
uniform float uFrame, uExpose, uGrain, uLight; // uLight: the level this moment is meant to have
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
    vec2 uv = (gl_FragCoord.xy+uWeave*px)/uRes;
    uv = .5+(uv-.5)*.994;
    float x = max(0.,texture(uImage,uv).r);
    vec2 at = uv-.5;
    // The iris follows what the leaves and trunks leave of the light, so no cut and no gesture flashes the room.
    float mean = max(textureLod(uPlate,vec2(.5),20.).r,.004);
    x *= clamp(pow(.27*uLight/mean,.62),.45,2.4);
    x *= uExpose*(1.-.5*smoothstep(.28,.82,length(at*vec2(1.05,.95))));
    float r = 1.-exp(-2.1*x);
    r = r*r*(1.7-.7*r)+.12*r*(1.-r); // toe of a pushed negative
    vec2 cell = gl_FragCoord.xy/(px*1.9)+vec2(hash(vec2(uFrame,3.)),hash(vec2(uFrame,7.)))*917.;
    float g = silver(cell)*.62+silver(cell*2.13+31.)*.38-.5;
    r += uGrain*g*(.05+.42*sqrt(max(r,0.))*(1.-.72*r));
    r = clamp(r,0.,1.);
    float hot = smoothstep(.72,1.,r);
    outColor = vec4(r*.985,.004*r+.045*hot*hot,.008*r+.035*r*r*r,1.);
}
