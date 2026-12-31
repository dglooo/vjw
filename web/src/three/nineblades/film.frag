#version 300 es
// ДЕВЯТЬ ЛЕЗВИЙ · the print: true black, umber iron, orange that burns to straw and never to white. Jagged edges are softened first.
precision highp float;
uniform sampler2D uImage;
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
vec3 tone(vec2 uv) {
    vec3 c = max(vec3(0.),texture(uImage,uv).rgb)*uExpose;
    c = max(vec3(0.),c-.0022);
    c = (c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); // Narkowicz's fit of ACES
    return pow(clamp(c,0.,1.),vec3(1./2.2));
}
float luma(vec3 c) { return dot(c,vec3(.4,.5,.1)); }
void main() {
    float px = uRes.y/1080.;
    vec2 uv = .5+((gl_FragCoord.xy+uWeave*px)/uRes-.5)*vec2(uFlip,1.)*.996, at = uv-.5, e = 1./uRes;
    vec3 c = tone(uv);
    // The four corners say which way an edge runs; the picture is averaged along it (after FXAA, Timothy Lottes, public domain).
    float a = luma(tone(uv+vec2(-.5,-.5)*e)), b = luma(tone(uv+vec2(.5,-.5)*e)), g = luma(tone(uv+vec2(-.5,.5)*e)), h = luma(tone(uv+vec2(.5,.5)*e)), m = luma(c);
    float low = min(m,min(min(a,b),min(g,h))), high = max(m,max(max(a,b),max(g,h)));
    if (high-low > .09) {
        vec2 d = vec2(g+h-a-b,a+g-b-h);
        d = clamp(d/(min(abs(d.x),abs(d.y))+max((a+b+g+h)*.03,.008)),-6.,6.)*e;
        vec3 x = .5*(tone(uv-d/6.)+tone(uv+d/6.)), y = .5*x+.25*(tone(uv-d*.5)+tone(uv+d*.5));
        float l = luma(y);
        c = l < low || l > high ? x : y;
    }
    c *= 1.-.42*smoothstep(.42,.95,length(at*vec2(1.1,1.)));
    vec2 q = gl_FragCoord.xy/(px*1.6)+vec2(hash(vec2(uFrame,3.)),hash(vec2(uFrame,7.)))*917.;
    float n = silver(q)*.62+silver(q*2.13+31.)*.38-.5;
    c += uGrain*n*(.008+.07*sqrt(c)*(1.-.6*c));
    outColor = vec4(c,1.);
}
