#version 300 es
// ТЕНИ · the print: red and black, nothing else. A black trunk stands at the glass; the exposure never moves.
precision highp float;
uniform sampler2D uImage; // red: light
uniform vec2 uRes, uWeave;
uniform vec4 uPost; // how far the trunk reaches into the picture, how it leans, how much light its bark holds, how it slides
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
float print_(float c) {
    c = 1.-exp(-1.9*c);
    return pow(c,.72)*smoothstep(-.012,.03,c);
}
float tone(vec2 uv) { return print_(max(0.,texture(uImage,uv).r)*uExpose); }
/** The trunk at the glass is far out of focus: no bark any more, only an edge and wet lights along it. */
float glass(float c, vec2 uv) {
    vec2 p = vec2(uv.x*uRes.x/uRes.y,uv.y);
    float in_ = uPost.x*uRes.x/uRes.y+uPost.y*(p.y-.5)+.006*sin(p.y*9.+2.)+.004*sin(p.y*23.)-p.x;
    if (uPost.x <= 0. || in_ < -.034) return c;
    float wet = .035*exp(-30.*max(0.,in_));
    if (in_ < .2) for (int i=0; i<34; i++) {
        float k = float(i), l = hash(vec2(k,11.)), r = .006+.012*hash(vec2(k,5.));
        vec2 q = vec2(in_-.012-.13*pow(hash(vec2(k,9.)),1.7),fract((k+hash(vec2(k,3.)))/34.+uPost.w)*1.2-.1-p.y)/vec2(r,r*(1.2+2.2*hash(vec2(k,7.))));
        wet += exp(-1.4*dot(q,q))*l*l*.9;
    }
    return mix(c,print_(uPost.z*(.006+.55*wet)),smoothstep(-.03,.03,in_));
}
void main() {
    float px = uRes.y/1080.;
    vec2 uv = .5+((gl_FragCoord.xy+uWeave*px)/uRes-.5)*vec2(uFlip,1.)*.994, at = uv-.5, e = 1./uRes;
    float c = tone(uv);
    // The four corners say which way an edge runs; the picture is averaged along it (after FXAA, Timothy Lottes, public domain).
    float a = tone(uv+vec2(-.5,-.5)*e), b = tone(uv+vec2(.5,-.5)*e), g = tone(uv+vec2(-.5,.5)*e), h = tone(uv+vec2(.5,.5)*e);
    float low = min(c,min(min(a,b),min(g,h))), high = max(c,max(max(a,b),max(g,h)));
    if (high-low > .05) {
        vec2 d = vec2(g+h-a-b,a+g-b-h);
        d = clamp(d/(min(abs(d.x),abs(d.y))+max((a+b+g+h)*.03,.008)),-6.,6.)*e;
        float x = .5*(tone(uv-d/6.)+tone(uv+d/6.)), y = .5*x+.25*(tone(uv-d*.5)+tone(uv+d*.5));
        c = y < low || y > high ? x : y;
    }
    c = glass(c,uv);
    c *= 1.-.42*smoothstep(.36,.9,length(at*vec2(1.05,.95)));
    vec2 q = gl_FragCoord.xy/(px*1.7)+vec2(hash(vec2(uFrame,3.)),hash(vec2(uFrame,7.)))*917.;
    c += uGrain*(silver(q)*.62+silver(q*2.13+31.)*.38-.5)*(.01+.14*sqrt(c)*(1.-.6*c));
    c = clamp(c,0.,1.);
    outColor = vec4(vec3(c,vec2(.045,.05)*c+.25*pow(c,12.))+vec3(.012,.002,.004),1.);
}
