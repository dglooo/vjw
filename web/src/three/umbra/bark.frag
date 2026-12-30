// Pine bark, once: long plates with deep cracks between them, scales on the plates. Height, and how it slopes around and up.
precision highp float;
uniform vec2 uRes;
out vec4 frag;
vec2 hash(vec2 p) { vec3 q = fract(vec3(p.xyx)*vec3(.1031,.103,.0973)); q += dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
float value(vec2 p, vec2 n) {
    vec2 i = floor(p), f = p-i;
    f = f*f*(3.-2.*f);
    return mix(mix(hash(mod(i,n)).x,hash(mod(i+vec2(1.,0.),n)).x,f.x),mix(hash(mod(i+vec2(0.,1.),n)).x,hash(mod(i+1.,n)).x,f.x),f.y);
}
/** How far it is to the next crack, in cells. */
float crack(vec2 p, vec2 n) {
    vec2 i = floor(p), f = p-i;
    float a = 9., b = 9.;
    for (int k=0; k<9; k++) {
        vec2 o = vec2(k%3,k/3)-1.;
        float d = length(o+.15+.7*hash(mod(i+o,n))-f);
        if (d < a) { b = a; a = d; } else b = min(b,d);
    }
    return b-a;
}
float bark(vec2 uv) {
    vec2 p = uv*vec2(6.,4.), w = p+vec2(.5*value(uv*vec2(6.,14.),vec2(6.,14.))+.2*value(uv*vec2(18.,40.),vec2(18.,40.)),0.);
    float plate = smoothstep(.02,.32,crack(w,vec2(6.,4.))), scale = smoothstep(.0,.3,crack(uv*vec2(17.,22.)+.8*value(uv*vec2(24.,30.),vec2(24.,30.)),vec2(17.,22.)));
    float fine = value(uv*vec2(60.,90.),vec2(60.,90.))*.6+value(uv*vec2(140.,200.),vec2(140.,200.))*.4;
    return plate*(.52+.3*scale+.18*fine);
}
void main() {
    vec2 uv = gl_FragCoord.xy/uRes, e = 1.5/uRes;
    float h = bark(uv);
    frag = vec4(h,(bark(uv+vec2(e.x,0.))-bark(uv-vec2(e.x,0.)))*uRes.x/1024.,(bark(uv+vec2(0.,e.y))-bark(uv-vec2(0.,e.y)))*uRes.y/1024.,1.);
}
