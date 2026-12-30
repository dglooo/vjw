// ПОДО ЛЬДОМ · night, red air, and black spruces on the far shore.
precision highp float;
uniform float uMirrored;
layout(location=0) out vec4 outColor;
vec2 dice(float i) { return fract(sin(vec2(i*12.9898,i*78.233))*vec2(43758.5453,22578.1459)); }
float spruces(vec2 a, float w, float tall, float seed) {
    float in_ = 0., px = 1.5*uTan.y/uRes.y;
    for (int j = -2; j < 3; j++) {
        float i = floor(a.x/w)+float(j);
        vec2 r = dice(i+seed);
        float x = a.x-(i+.5+.8*(r.x-.5))*w, top = tall*(.4+.6*r.y*r.y+.22*sin(i*.37+seed)), y = a.y/top;
        if (y > 1.) continue;
        float saw = fract(y*(9.+5.*r.x)+.2*sin(x/w*17.+i)), wide = min(w*1.6,.26*top)*(.02+pow(1.-max(y,0.),.85))*(.5+.5*(1.-saw))*(.7+.6*r.x);
        in_ = max(in_,smoothstep(wide+px,wide-px,abs(x)));
    }
    return in_;
}
void main() {
    vec3 d = normalize(uLook*vec3((gl_FragCoord.xy/uRes*2.-1.)*uTan,1.));
    if (uMirrored > .5) d.y = -d.y;
    if (uEyeAt.y < -.5) { outColor = vec4(RED*(.02+.05*fires(uEyeAt.xz+d.xz*3.)),60.); gl_FragDepth = .99999; return; }
    vec3 col = haze(d);
    vec2 a = vec2(atan(d.x,-d.z),d.y/max(length(d.xz),.01));
    float shore = .06+.24*smoothstep(.1,.95,abs(a.x-.03));
    if (a.y < .4) {
        float low = exp(-26.*max(a.y,0.));
        col = mix(col,.38*col,spruces(a,.012,shore*.75,3.));
        col = mix(col,.06*col+RED*.012*uFire[0].w*low,max(spruces(a,.017,shore,17.),smoothstep(.0,-.012,a.y-shore*(.2+.12*texture(uIce,vec2(a.x*2.,.3)).a))));
        col += RED*.035*uFire[0].w*low*low;
    }
    outColor = vec4(col,150.);
    gl_FragDepth = .99999;
}
