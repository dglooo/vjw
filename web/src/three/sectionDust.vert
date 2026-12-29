precision highp float;
precision highp int;

uniform mat4 viewMatrix, projectionMatrix;
uniform vec4 uPlace[24], uForm[24], uLean[24], uSpark[4]; // spark bank: age, seed, force
uniform vec4 uSolid, uFire, uAir;                         // air: camera depth, travel, time, viewport height
in vec3 position;   // quad corner −1…1 across, 0…1 along
in vec4 seed;
out vec2 vQuad;
flat out vec4 vTint; // light, softness of the disc

const float S6 = 1.0471975512;
vec2 dir(float a) { return vec2(cos(a),sin(a)); }
vec2 hull(float s) { return 1.56*vec2(1.-.30*s,1.+.30*s); }
vec4 rnd(vec4 s, float k) { return fract(sin(s*vec4(12.9898,78.233,37.719,9.151)+k*vec4(4.1,7.7,1.3,5.9))*43758.5453); }

// Turns v by the lean of a slab about an axis in its own cut; back undoes it.
vec3 tip(vec3 v, vec2 lean, float back) {
    float a = length(lean);
    if (a < .0001) return v;
    vec3 k = vec3(lean.y,-lean.x,0.)/a;
    float c = cos(a), s = back*sin(a);
    return v*c+cross(k,v)*s+k*dot(k,v)*(1.-c);
}

// A point on the ground edge of slab id: side k, t along it, on the near or the far cut.
vec3 rim(int id, float k, float t, float cut) {
    vec4 place = uPlace[id];
    vec2 h = hull(uForm[id].y+uSolid.w*cut*uSolid.x);
    bool even = mod(k,2.) < .5;
    float here = even ? h.x : h.y, next = even ? h.y : h.x, side = (2.*next-here)*.5773502692;
    vec2 n = dir(S6*k+place.w), p = n*(here+.012)+vec2(-n.y,n.x)*side*t;
    return place.xyz+tip(vec3(p,cut*(uSolid.x+.004)),uLean[id].xy,1.);
}

void main() {
    vec3 a, b;
    vec3 light;
    float width, soft = 1.;
    if (seed.w >= 0.) {
        // Dust hangs in the hall and streams past with the flight. Slabs warm it, the lamp behind chills it.
        float span = 15.;
        a = vec3((seed.xy-.5)*vec2(17.,11.),uAir.x+.4-mod(seed.z*span-uAir.y,span));
        a += .13*vec3(sin(uAir.z*(.31+seed.w)+seed.x*40.),cos(uAir.z*(.23+seed.z)+seed.y*31.),sin(uAir.z*.2+seed.z*50.));
        float warm = 0.;
        for (int i = 0; i < 24; i++) {
            vec3 d = a-uPlace[i].xyz;
            float out_ = max(0.,length(d.xy)-1.35);
            warm += uForm[i].z*exp2(-1.9*out_*out_-2.6*d.z*d.z);
        }
        float twinkle = .55+.45*sin(uAir.z*(1.1+2.*seed.x)+seed.y*60.);
        light = vec3(1.,.20,.05)*min(warm,2.)*(1.1+.9*uFire.y)*(1.-.8*uFire.w)
              + vec3(.42,.62,1.)*.26*smoothstep(-3.,5.,a.x*.6+a.y)*exp2(-.11*dot(a.xy,a.xy));
        light *= twinkle*(.45+1.7*seed.w*seed.w);
        width = .0042+.0062*seed.w*seed.w;
        b = a+vec3(0.,0.,.012+uFire.z*.3);
    } else {
        // Hats: a few points on the edges of the nearer slabs throw a short spray, like steel on a wheel.
        float bank = -seed.w-1., spot = floor(seed.x*5.);
        vec4 hat = uSpark[int(bank+.5)];
        vec4 r = rnd(vec4(spot,spot+3.1,1.7*spot,.7),hat.y), q = rnd(seed.yzxy+vec4(0.,.3,.6,.9),hat.y+3.7);
        float life = .11+.17*q.w, t = hat.x/life, cut = r.w < .75 ? 1. : -1., k = floor(r.y*6.), at = 1.5*r.z-.75;
        int id = int(floor(r.x*r.x*12.));
        vec3 from = rim(id,k,at,cut), along = normalize(rim(id,k,at+.1,cut)-from)*(fract(r.z*7.) < .5 ? -1. : 1.);
        vec3 throw_ = along*(1.2+5.2*q.x)+normalize(from-uPlace[id].xyz)*(.2+2.1*q.y*q.y)+vec3(q.zw-.5,q.x*q.y)*1.3;
        a = from+throw_*(1.-exp(-7.*hat.x))/7.;
        b = from+throw_*(1.-exp(-7.*max(0.,hat.x-.03)))/7.;
        light = mix(vec3(1.,.62,.30),vec3(1.,.93,.80),max(0.,1.-1.4*t))*7.*hat.z*pow(max(0.,1.-t),1.5);
        width = .0075;
        soft = 0.;
    }
    vec4 ea = viewMatrix*vec4(a,1.), eb = viewMatrix*vec4(b,1.);
    float near_ = max(.05,-ea.z), pixel = uSolid.z*near_;
    // Out of focus close to the lens and never smaller than a pixel: the light spreads, it does not grow.
    float disc = width+soft*max(0.,.020*(1.7-near_))+soft*max(0.,(near_-9.)*.0006), wide = max(disc,.75*pixel);
    light *= (width*width)/(wide*wide)*mix(1.,2.4,soft)*exp2(-pow(near_/13.,2.))*smoothstep(.12,.5,near_)*mix(1.,.35+.65*smoothstep(1.,4.,near_),soft);
    vec4 ca = projectionMatrix*ea, cb = projectionMatrix*eb;
    vec2 aspect = vec2(projectionMatrix[1][1]/projectionMatrix[0][0],1.);
    vec2 line = (cb.xy/max(cb.w,.05)-ca.xy/max(ca.w,.05))*aspect;
    vec2 along = length(line) > .0001 ? normalize(line) : vec2(1.,0.), across = vec2(-along.y,along.x);
    float grow = wide*projectionMatrix[1][1]/near_;
    vec4 p = mix(ca,cb,position.y);
    p.xy += (across*position.x+along*(2.*position.y-1.))*grow/aspect*p.w;
    p.z -= .0006*p.w;
    vQuad = vec2(position.x,2.*position.y-1.);
    vTint = vec4(light,soft);
    if (-ea.z < .08 || max(light.r,light.b) < .0015) p = vec4(2.,2.,2.,1.);
    gl_Position = p;
}
