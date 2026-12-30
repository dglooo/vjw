// Shared by the solver passes. The body behind the sheet as a distance field, and the knots.
uniform highp sampler2D uX;
uniform vec4 uA[LIMBS], uB[LIMBS], uBall[SLOTS];
uniform vec3 uDrag[SLOTS]; // how far each part moved in this step
uniform vec4 uKnot[KNOTS], uTie[KNOTS]; // where it is and how hard it holds; its cell, reach and gather

vec3 at(ivec2 c) { return texelFetch(uX,c,0).xyz; }
// The sheet when nobody touches it, metres from its centre.
vec2 flat_(vec2 c) { return (c/vec2(GRID-1)-.5)*SHEET; }

// Outward normal and distance. The limbs of one part melt into each other, two parts do not.
vec4 flesh(vec3 p, out vec3 drag) {
    float best = 9.;
    vec3 g = vec3(0.,0.,1.);
    drag = vec3(0.);
    for (int s=0; s<SLOTS; s++) {
        vec4 ball = uBall[s];
        if (ball.w<=0. || distance(p,ball.xyz)>ball.w) continue;
        float d = 9., melt = max(.03,uA[s*PART].w*.42);
        vec3 n = g;
        for (int i=s*PART; i<(s+1)*PART; i++) {
            vec4 a = uA[i], b = uB[i];
            if (a.w<=0.) break;
            vec3 pa = p-a.xyz, ba = b.xyz-a.xyz;
            float h = clamp(dot(pa,ba)/dot(ba,ba),0.,1.);
            vec3 q = pa-ba*h;
            float l = length(q), e = l-mix(a.w,b.w,h), m = clamp(.5+.5*(d-e)/melt,0.,1.);
            n = mix(n,q/max(l,1e-4),m);
            d = mix(d,e,m)-melt*m*(1.-m);
        }
        if (d<best) { best = d; g = normalize(n); drag = uDrag[s]; }
    }
    return vec4(g,best);
}
