// Reads the solved sheet: place, normal, threads under load, shadow of the side light, hollows, and the body against the back light.
precision highp float;
precision highp int;
layout(location=0) out highp vec4 place;
layout(location=1) out vec4 normal; // xyz, light from the side that arrives here
layout(location=2) out vec4 strain; // direction of the pull as a double angle × its strength, buckling, stretch
layout(location=3) out vec4 depth;  // openness, back light that passes the body, contact, height over the plane
uniform highp sampler2D uWas;
uniform float uBetween, uFree;
uniform vec3 uLamp, uBack;

vec3 here(ivec2 c) {
    c = clamp(c,ivec2(0),GRID-1);
    return mix(texelFetch(uWas,c,0).xyz,texelFetch(uX,c,0).xyz,uBetween);
}
void main() {
    ivec2 c = ivec2(gl_FragCoord.xy);
    vec2 cell = SHEET/vec2(GRID-1);
    vec3 p = here(c), r = here(c+ivec2(1,0)), l = here(c-ivec2(1,0)), t = here(c+ivec2(0,1)), b = here(c-ivec2(0,1));
    vec3 du = (r-l)*(c.x==0 || c.x==GRID.x-1 ? 1. : .5)/cell.x, dv = (t-b)*(c.y==0 || c.y==GRID.y-1 ? 1. : .5)/cell.y;
    vec3 n = normalize(cross(du,dv)+vec3(0.,0.,1e-6));
    place = vec4(p,texelFetch(uX,c,0).w);

    vec3 wu = (here(c+ivec2(3,0))-here(c-ivec2(3,0)))/(6.*cell.x), wv = (here(c+ivec2(0,3))-here(c-ivec2(0,3)))/(6.*cell.y);
    float E = dot(wu,wu), F = dot(wu,wv), G = dot(wv,wv), mid = .5*(E+G), half_ = .5*(E-G), k = sqrt(half_*half_+F*F);
    float long_ = sqrt(mid+k), short_ = sqrt(max(0.,mid-k));
    strain = vec4(vec2(half_,F)/max(k,1e-4)*smoothstep(.01,.12,long_-short_),clamp(1.-short_,0.,1.),long_-1.);

    // The lamp stands almost in the plane of the sheet. Walk towards it over the relief.
    float lit = 1., open = 0.;
    if (uFree<.5) {
        vec2 way = normalize(uLamp.xy), step_ = way/cell;
        float rise = 1.7*uLamp.z/length(uLamp.xy); // higher than the shading lamp, or one hand would black out half of the sheet
        for (int i=1; i<22; i++) {
            float s = .07*float(i)*(1.+.12*float(i));
            ivec2 q = c+ivec2(step_*s+.5);
            if (any(lessThan(q,ivec2(0))) || any(greaterThanEqual(q,GRID))) break;
            vec3 o = here(q);
            float over = (o.z-p.z)/max(.05,dot(o.xy-p.xy,way));
            lit = min(lit,smoothstep(-.03,.03+.5/(1.+s*2.),rise-over+.02));
        }
        for (int i=0; i<20; i++) {
            float a = float(i)*2.39996, s = .16+.085*float(i);
            vec3 o = here(c+ivec2(vec2(cos(a),sin(a))*s/cell))-p;
            open += clamp(1.-1.5*dot(o,n)/length(o),0.,1.);
        }
        open /= 20.;
    } else open = 1.;
    normal = vec4(n,lit);
    vec3 drag;
    float pass = 1., near = flesh(p,drag).w;
    for (int i=1; i<6; i++) {
        float s = .16*float(i)*float(i)*.6+.1;
        pass = min(pass,smoothstep(-.1,.18+.35*s,flesh(p+uBack*s,drag).w));
    }
    depth = vec4(open,pass,1.-smoothstep(THICK,THICK+.12,near),p.z);
}
