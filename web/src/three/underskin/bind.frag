// Threads, knots and skin. A thread never grows, but it may buckle. Every pass looks further or closer along the weave.
precision highp float;
precision highp int;
uniform int uStride;
uniform float uGive, uStiff, uFree, uGrip; // stretch of wet cloth, resistance to a fold, 1 = torn off, friction
out vec4 frag;

void main() {
    ivec2 c = ivec2(gl_FragCoord.xy);
    vec3 p = at(c), sum = vec3(0.), mean = vec3(0.);
    float n = 0., m = 0., pull = 0.;
    vec2 cell = SHEET/vec2(GRID-1);
    // Near neighbours keep their distance, so slack has to buckle. Far ones may come as close as they like.
    float tight = uStride<2 ? 1. : uStride<3 ? .995 : uStride<5 ? .98 : uStride<9 ? .86 : 0.;
    for (int y=-1; y<2; y++) for (int x=-1; x<2; x++) {
        if (x==0 && y==0) continue;
        ivec2 d = ivec2(x,y)*uStride, q = c+d;
        if (any(lessThan(q,ivec2(0))) || any(greaterThanEqual(q,GRID))) continue;
        bool skew = x!=0 && y!=0; // cloth shears easily, threads do not stretch
        vec3 e = at(q)-p;
        float l = max(length(e),1e-5), L = length(vec2(d)*cell), hi = L*(1.+(skew ? .06 : uGive)), lo = L*tight*(skew ? .8 : 1.);
        float w = skew ? .5 : 1., x_ = l>hi ? l-hi : l<lo ? .7*(l-lo) : 0.;
        if (x_!=0.) { sum += .5*w*x_*e/l; n += w; }
        if (x_>0.) pull += w*x_/L;
        if (!skew) { mean += at(q); m += 1.; }
    }
    p += 1.25*sum/max(n,1.);
    if (m>3.5 && uStride<3) p = mix(p,mean/4.,uStiff);
    // No cell gets further from a knot than its threads allow. This is what draws the rays.
    vec2 rest = flat_(vec2(c));
    for (int i=0; i<KNOTS; i++) {
        float hold = uKnot[i].w;
        if (hold<=0.) continue;
        vec2 off = rest-flat_(uTie[i].xy);
        float far = length(off), L = far*(1.+.6*uGive)+.02;
        vec3 e = uKnot[i].xyz-p;
        float l = length(e);
        if (l>L) p += e*(1.-L/l)*.85*hold;
        float near = 1.-smoothstep(.35,1.,far/uTie[i].z);
        p = mix(p,uKnot[i].xyz+vec3(off*uTie[i].w,.06*sin(far*31.+atan(off.y,off.x)*5.)),near*hold);
    }
    vec3 drag;
    vec4 skin = flesh(p,drag);
    float deep = THICK-skin.w;
    if (deep>0.) {
        // Behind the sheet everything leads out through its face, on a torn sheet it leads out of the body.
        vec3 g = mix(normalize(vec3(skin.xy*.4,abs(skin.z)+.4)),skin.xyz,uFree);
        p += g*min(deep,.3)+(drag-g*dot(drag,g))*uGrip;
    }
    p.y = max(p.y,.04);
    frag = vec4(p,pull);
}
