#version 300 es
// СТОЛБЫ · the print. Black, cold steel and one acid green; the exposure never moves. Jagged edges are softened first.
precision highp float;
uniform sampler2D uImage; // red: cold light, blue: acid light
uniform vec2 uRes, uWeave;
uniform float uFrame, uExpose, uGrain, uFlip;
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
vec2 tone(vec2 uv) {
    vec2 c = max(vec2(0.),texture(uImage,uv).rb)*vec2(uExpose,1.);
    c = 1.-exp(-vec2(2.1,1.45)*c);
    return pow(c,vec2(.68,.74))*smoothstep(-.012,.03,c); // clean blacks, an open middle
}
float luma(vec2 c) { return max(c.x,.9*c.y); }
void main() {
    float px = uRes.y/1080.;
    vec2 uv = .5+((gl_FragCoord.xy+uWeave*px)/uRes-.5)*vec2(uFlip,1.)*.994, at = uv-.5, e = 1./uRes, c = tone(uv);
    // The four corners say which way an edge runs; the picture is averaged along it (after FXAA, Timothy Lottes, public domain).
    float a = luma(tone(uv+vec2(-.5,-.5)*e)), b = luma(tone(uv+vec2(.5,-.5)*e)), g = luma(tone(uv+vec2(-.5,.5)*e)), h = luma(tone(uv+vec2(.5,.5)*e)), m = luma(c);
    float low = min(m,min(min(a,b),min(g,h))), high = max(m,max(max(a,b),max(g,h)));
    if (high-low > .05) {
        vec2 d = vec2(g+h-a-b,a+g-b-h);
        d = clamp(d/(min(abs(d.x),abs(d.y))+max((a+b+g+h)*.03,.008)),-6.,6.)*e;
        vec2 x = .5*(tone(uv-d/6.)+tone(uv+d/6.)), y = .5*x+.25*(tone(uv-d*.5)+tone(uv+d*.5));
        float l = luma(y);
        c = l < low || l > high ? x : y;
    }
    c.x *= 1.-.34*smoothstep(.4,.9,length(at*vec2(1.05,.95)));
    vec2 q = gl_FragCoord.xy/(px*1.7)+vec2(hash(vec2(uFrame,3.)),hash(vec2(uFrame,7.)))*917.;
    float n = silver(q)*.62+silver(q*2.13+31.)*.38-.5;
    c.x += uGrain*n*(.012+.15*sqrt(c.x)*(1.-.6*c.x));
    vec3 steel = c.x*mix(vec3(.88,.98,.88),vec3(.96,1.,.93),c.x), acid = c.y*mix(vec3(.62,.9,.0),vec3(.9,1.,.24),c.y*c.y);
    outColor = vec4(1.-(1.-steel)*(1.-acid)+vec3(.006,.009,.011),1.);
}
