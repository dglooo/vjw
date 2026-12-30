// What stands in the mist, and the water: it holds the wood upside down, breaks the light into streaks, and the shadows lie on it.
precision highp float;
uniform highp sampler2D uWorld, uFog;
uniform sampler2D uNoise;
uniform vec2 uRes;
uniform vec4 uRings[RINGS]; // where, how old (s), how strong
uniform vec3 uDrip; // the last hat: its number, how old, how loud
uniform float uFlow, uFilm, uLow;
out vec4 frag;
vec4 noiseAt(vec2 p) { return texture(uNoise,p/256.*8.); }
/** Ripples that are as wide and as flat on the screen near by as far away. */
vec4 ripple(vec2 p, float d) {
    float l = log2(max(d,2.)/5.3), k = exp2(floor(l));
    return mix(noiseAt(p*vec2(2.2,9.6)/vec2(k,k*k)),noiseAt(p*vec2(1.1,2.4)/vec2(k,k*k)),l-floor(l));
}
vec3 mist(vec2 uv, float z) { // in front of something as deep as z
    ivec2 last = textureSize(uFog,0)-1;
    vec2 p = uv*vec2(last+1)-.5, i = floor(p), f = p-i;
    vec4 a = vec4(0.);
    for (int k=0; k<4; k++) {
        ivec2 o = ivec2(k&1,k>>1);
        vec2 w = mix(1.-f,f,vec2(o));
        vec4 s = texelFetch(uFog,clamp(ivec2(i)+o,ivec2(0),last),0);
        float r = (s.w-z)/(z+.02);
        a += vec4(s.xyz,1.)*(w.x*w.y+.002)/(.004+r*r);
    }
    return a.xyz/a.w;
}
void main() {
    vec2 uv = gl_FragCoord.xy/uRes;
    vec4 c = textureLod(uWorld,uv,0.);
    vec3 look = uLook*vec3((uv*2.-1.)*uTan,1.), m = mist(uv,c.w);
    float light = m.x+m.z*c.x;
    vec2 lens = c.zw;
    if (look.y < 0. && c.y < .99) {
        float z = uEyeAt.y/max(-look.y,1e-4), d = z*length(look);
        vec3 p = uEyeAt+look*z, v = -normalize(look);
        float calm = 1./(1.+.035*d);
        vec4 slow = noiseAt(p.xz*vec2(.16,.3)+vec2(.03,.06)*uFlow), chop = noiseAt(p.xz*vec2(.7,2.1)-vec2(.11,.07)*uFlow+.45*slow.rg), fine = ripple(p.xz+.06*uFlow+.12*chop.gb,d);
        vec2 swell = .05*(slow.ga-.5)+.075*(chop.rg-.5)*sqrt(calm), slope = swell+.06*(fine.rb-.5)*calm;
        float crest = 0., foam = 0.;
        // A weight lands on the water as a ring. The giant's are faster and higher: they break, and one sees that even in his shadow.
        for (int i=0; i<RINGS; i++) {
            vec4 g = uRings[i];
            if (g.w <= 0.) continue;
            vec2 q = p.xz-g.xy;
            float r = length(q), big = max(0.,g.w-1.6), x = (r-(5.2+5.*big)*g.z-.2)/((.16+.5*g.z)*(1.+2.*big)), wave = exp(-x*x)*exp((min(1.,big)*.8-1.5)*g.z)*g.w;
            slope += .12*wave*sin(5.*x)*q/max(r,.1);
            crest += wave*max(0.,cos(3.*x))*smoothstep(.35,.7,chop.b);
            foam += big*wave*exp(-9.*(x-.5)*(x-.5))*smoothstep(.42,.75,.5*chop.b+.5*fine.g);
        }
        // Rain, and the drops that a hat shakes off the needles.
        for (int i=0; i<2; i++) {
            float size = i == 0 ? 1.9 : .8, old = 0.;
            vec2 at = p.xz*size+float(i)*7.3, cell = floor(at);
            vec4 drop = noiseAt(cell*1.7+.5+(i == 1 ? uDrip.x*3.1 : 0.));
            old = i == 0 ? fract(uFlow*.45+drop.z*3.) : uDrip.y*1.6+.15*drop.z;
            vec2 q = at-cell-.3-.4*drop.xy;
            float ring = length(q)-.42*old, drip = exp(-ring*ring*(i == 0 ? 700. : 1100.))*max(0.,1.-old)*(i == 0 ? step(.5,drop.w)*.6 : uDrip.z*step(.35,drop.w));
            drip *= smoothstep(26.,6.,d);
            slope += .1*drip*q/max(length(q),.02);
            crest += .6*drip;
        }
        vec3 n = normalize(vec3(slope.x,1.,slope.y)), r = reflect(-v,n), beam = reflect(-v,normalize(vec3(.45*slope.x,1.,slope.y)));
        // Seen flat, a ripple moves what it mirrors far up and down: long broken streaks.
        vec2 bend = slope*vec2(.5,-2.6)*(.3+.7*min(1.,6./d));
        float held = 0.;
        for (int i=0; i<5; i++) {
            vec2 q = clamp(uv+bend*(.55+.3*float(i))+vec2(0.,(float(i)-2.)*.004),vec2(.001),vec2(.999));
            vec4 s = textureLod(uWorld,q,0.);
            vec3 a = textureLod(uFog,q,0.).xyz;
            float ok = step(s.y,.3)*step(q.y,uv.y+.5);
            held += ok > 0. ? a.y+a.z*s.x : m.y;
        }
        held /= 5.;
        float facing = clamp(dot(n,v),0.,1.), fresnel = .1+.9*pow(1.-facing,3.2), open = 1., path = 0., to = glow(normalize(r));
        float glint = pow(smoothstep(.45,.77,.3*chop.g+.7*fine.g+.7*slope.y),1.6);
        // The shadows lie on the water, longer than they should, and ripples break their edges. Where nobody stands in it, each lamp has a broken path of light to the lens.
        // Where one sees nothing but shadows, long smooth ripples of uneven length run along their edges, higher further from the feet.
        float wave = 2.3*p.z+1.9*sin(.8*p.x+.5*uFlow)+1.4*sin(.7*p.z-.4*uFlow)-1.2*uFlow;
        vec2 drift = uLow > 0. ? swell*(1.5+.16*d) : vec2(.1*sin(wave)+.03*sin(2.3*wave+1.7*p.x),.06*sin(.7*wave+1.9*p.x))*(.4+slow.r);
        for (int i=0; i<LAMPS; i++) if (uDark[i].x > 0.) {
            float away = max(0.,dot(p.xz-uLamp[i].xz,uStand[i].xy)*uStand[i].w-1.);
            vec2 on = p.xz+drift*(uLow > 0. ? 1. : .15+min(1.1,1.3*away));
            vec3 low = vec3(on.x,-uLow*uLamp[i].y*max(0.,dot(on-uLamp[i].xz,uStand[i].xy)*uStand[i].w-1.),on.y); // as if the lamp hung lower
            float free = 1.-shadow(i,low,1.);
            open *= free;
            vec3 t = normalize(uLamp[i]*vec3(1.,1.-uLow,1.)-p);
            float side = (beam.x*t.z-beam.z*t.x)/max(.05,length(beam.xz)*length(t.xz)), up = beam.y-t.y;
            path += free*exp(-900.*side*side-14.*up*up)*step(0.,dot(beam.xz,t.xz))*min(1.,uDark[i].x*1.4);
        }
        float water = ((held*(.78+.9*glint)+uRed*to*(.04+.4*glint+1.1*crest)+uRed*path*(.3+2.6*glint))*fresnel+uRed*glow(look/length(look))*uFilm*(.75+.5*chop.b))*(.12+.88*open*open)+uRed*.3*foam*(.3+to)*fresnel; // no light reaches the water in a shadow
        light = m.x+mix(water*exp(-uAir.x*(1.+uAir.y)*d),m.z*c.x,c.y);
        lens = mix(kept(0.,0.,p).zw,c.zw,c.y);
    }
    frag = vec4(light,0.,lens);
}
