// МНОГОРУКОСТЬ · the tracery: a rose of twelve petals, twelve circles through one middle, a compass. Hair-thin gold, fixed to the sun.
precision highp float;
uniform vec4 uRose; // size, turn, how far the petals are open, how bright
uniform float uTight;
layout(location=0) out vec4 frag;
const float PI = 3.14159265;
void main() {
    vec2 p = plane(gl_FragCoord.xy,.55)-uSun.xy;
    vec3 w = wave(p);
    p -= w.xy*1.6;
    float px = pixel(.55)/uRose.x, c = cos(uRose.y), s = sin(uRose.y), hair = max(.0009,.36*px);
    vec2 q = mat2(c,s,-s,c)*p/uRose.x;
    float r = length(q), a = atan(q.x,q.y), sector = PI/6., f = a-sector*round(a/sector), sum = 0.;
    vec2 u = r*vec2(cos(f),sin(f)); // folded into one of twelve
    #define LINE(d,much) sum = max(sum,(much)*smoothstep(hair+px,hair-px*.4,abs(d)))
    // Petals: two arcs from the middle to the tip.
    float open = uRose.z, l = .36*open, b = .135*open*mix(1.,.6,uTight), rho = (l*l+b*b)/(2.*b);
    for (int k=-2; k<=2; k++) {
        float g = float(k)*sector;
        vec2 v = mat2(cos(g),-sin(g),sin(g),cos(g))*u;
        if (v.x > 0. && v.x < 2.*l) LINE(length(vec2(v.x-l,abs(v.y)+rho-b))-rho,1.);
    }
    // Circles through the middle; the tension draws them together.
    float half_ = .5*mix(.55,1.,open/(.4+.6*open))*mix(1.,.72,uTight);
    for (int k=-5; k<=6; k++) {
        float g = float(k)*sector;
        LINE(length(u-half_*vec2(cos(g),sin(g)))-half_,k%2==0 ? .42 : .12);
    }
    LINE(r-1.,1.);
    LINE(r-.982,.22);
    LINE(r-2.*l,.3);
    if (r > 2.*l && r < 1.) LINE(u.y,.7);
    float tick = PI/60., g = a-tick*round(a/tick);
    if (r > .982 && r < 1.) LINE(r*sin(g),.3);
    float up = abs(a) < .5*sector ? 1. : 0.;
    if (r < 1.) LINE(u.y+(1.-up),.8);
    vec2 e = (gl_FragCoord.xy/uRes-.5)*2.;
    float edge = 1.-smoothstep(.75,1.15,length(e*vec2(.95,.7)));
    frag = vec4(vec3(1.7,.8,.16)*sum*uRose.w*(1.+1.4*w.z)*mix(.55,1.,edge),0.);
}
