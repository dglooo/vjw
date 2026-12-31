#version 300 es
// ФИБОНАЧЧИ · the print: true black, acid lime, white only where light strikes. The exposure never moves.
precision highp float;
uniform sampler2D uImage;
uniform vec2 uRes;
uniform float uFrame, uGrain, uFlip;
out vec4 outColor;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float luma(vec3 c) { return dot(c,vec3(.3,.6,.1)); }
vec3 tone(vec2 uv) {
    vec3 c = max(vec3(0.),texture(uImage,uv).rgb);
    c = 1.-exp(-1.85*c);
    c = pow(c,vec3(.7))*smoothstep(-.004,.03,max(c.r,max(c.g,c.b)));
    return max(vec3(0.),mix(vec3(luma(c)),c,1.42)); // the curve pales the green, this gives it back
}
void main() {
    vec2 uv = .5+(gl_FragCoord.xy/uRes-.5)*vec2(uFlip,1.), e = 1./uRes, at = uv-.5;
    vec3 c = tone(uv);
    float a = luma(tone(uv+vec2(-.5,-.5)*e)), b = luma(tone(uv+vec2(.5,-.5)*e)), g = luma(tone(uv+vec2(-.5,.5)*e)), h = luma(tone(uv+vec2(.5,.5)*e)), m = luma(c);
    // The corners say which way an edge runs; the picture is averaged along it (after FXAA, Timothy Lottes, public domain).
    if (max(m,max(max(a,b),max(g,h)))-min(m,min(min(a,b),min(g,h))) > .06) {
        vec2 d = vec2(g+h-a-b,a+g-b-h);
        d = clamp(d/(min(abs(d.x),abs(d.y))+max((a+b+g+h)*.03,.008)),-6.,6.)*e;
        c = .5*(tone(uv-d/6.)+tone(uv+d/6.));
    }
    c *= 1.-.22*smoothstep(.35,.85,length(at*vec2(1.05,.95)));
    float px = uRes.y/1080., n = hash(floor(gl_FragCoord.xy/(px*1.5))+vec2(hash(vec2(uFrame,3.)),hash(vec2(uFrame,7.)))*917.)-.5;
    c += uGrain*n*(.006+.05*sqrt(luma(c)));
    outColor = vec4(c,1.);
}
