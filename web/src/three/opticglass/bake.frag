// СТЕКЛО · what the years do to a face, drawn once, repeats without a seam: scratches, dust, wiped fingers, frost.
precision highp float;
precision highp int;
uniform vec2 uRes;
layout(location=0) out vec4 outColor;
uint mixer(uint n) { n = (n^(n>>15u))*2246822519u; n = (n^(n>>13u))*3266489917u; return n^(n>>16u); }
vec4 dice(ivec2 p, int per, uint seed) {
    p = (p%per+per)%per;
    uint n = mixer(uint(p.x)*73856093u^uint(p.y)*19349663u^seed*83492791u), m = mixer(n+77u);
    return vec4(float(n&65535u),float(n>>16u),float(m&65535u),float(m>>16u))/65535.;
}
float wave(vec2 x, int per, uint seed) {
    ivec2 i = ivec2(floor(x));
    vec2 f = fract(x), u = f*f*(3.-2.*f);
    return mix(mix(dice(i,per,seed).x,dice(i+ivec2(1,0),per,seed).x,u.x),mix(dice(i+ivec2(0,1),per,seed).x,dice(i+1,per,seed).x,u.x),u.y);
}
/** One scratch and one grain of dust in every cell. */
vec2 marks(vec2 uv, int per, uint seed, float fine) {
    vec2 x = uv*float(per), f = fract(x), c = vec2(0.);
    ivec2 i = ivec2(floor(x));
    float px = float(per)/uRes.x;
    for (int j = 0; j < 9; j++) {
        ivec2 o = ivec2(j%3-1,j/3-1);
        vec4 a = dice(i+o,per,seed), b = dice(i+o,per,seed+31u);
        vec2 v = f-vec2(o)-a.xy, e = vec2(cos(6.283*a.z),sin(6.283*a.z));
        float along = dot(v,e), across = dot(v,vec2(-e.y,e.x)), half_ = .25+.7*b.x;
        across += (b.y-.5)*.5*(along*along-half_*half_);
        c.x = max(c.x,smoothstep(px*(fine+.4),px*fine*.4,abs(across))*smoothstep(half_,half_*.6,abs(along))*b.z*b.z*(.55+.45*sin(along*37.+a.w*9.)));
        vec2 g = f-vec2(o)-b.xy;
        c.y = max(c.y,smoothstep(px*(1.+2.2*a.w*a.w),px*.4,length(g*vec2(1.,.6+a.x)))*step(.45,b.w)*b.w);
    }
    return c;
}
void main() {
    vec2 uv = gl_FragCoord.xy/uRes, m = vec2(0.);
    m = max(m,marks(uv,3,1u,1.4));
    m = max(m,marks(uv,5,2u,1.));
    m = max(m,marks(uv,9,3u,.9)*vec2(.9,1.));
    m = max(m,marks(uv,17,4u,.8)*vec2(.7,1.));
    m = max(m,marks(uv,31,5u,.7)*vec2(.55,.9));
    m = max(m,marks(uv,57,6u,.6)*vec2(.4,.7));
    float cloud = 0., frost = 0., k = .5;
    for (int o = 0; o < 6; o++) {
        cloud += k*wave(uv*float(4<<o),4<<o,uint(o)+41u);
        frost += k*wave(uv*float(24<<min(o,4)),24<<min(o,4),uint(o)+61u);
        k *= .5;
    }
    outColor = vec4(m,smoothstep(.25,.75,cloud),smoothstep(.2,.8,frost));
}
