precision highp float;
precision highp int;
uniform mat4 modelViewMatrix, projectionMatrix;
uniform vec2 uRes;
uniform vec4 uPhase; // clock, current, roll, sub pressure
uniform vec3 uTide;  // comb, turn clock, swell
uniform vec4 uStrokes;
in vec3 position;
out vec2 vLocal;
flat out vec4 vLight;

float t, flow, roll, lift, angle, bank, ripple;
vec4 seed;

// Fixed roots. A bend always carries its own pin, even as the focal plane moves.
vec4 roots(uint id) {
    uvec4 h = id*1664525u + uvec4(23817,194731,46327,924617);
    h = (h ^ (h >> 16u))*2246822519u;
    h = (h ^ (h >> 13u))*3266489917u;
    return vec4(h ^ (h >> 16u))*(1./4294967296.);
}

// q = 0 at the light guide's end, 1 at the buried root.
vec3 strand(float q) {
    float reach = q*(.69 + .62*seed.z);
    if (gl_InstanceID < 1400) {
        float x = 1.57*seed.x - 1.39 + .24*reach;
        float y = seed.z > .5 ? .59 + .12*seed.y + .2*reach : -.19+.064*seed.y-.12*reach;
        return vec3(x, y+.041*sin(5.*x+.81*t)+roll*.38*sign(y), -.71-.22*seed.w);
    }
    if (gl_InstanceID >= 12800) {
        float d = bank*bank;
        float x = 2.24*seed.x-1.12;
        float cur = 5.9*x + 7.4*d - 1.33*flow;
        x += (.11+.21*d)*reach + .105*sin(cur-1.9*reach);
        float y = -.156-.041*bank-.086*d*d-.076*reach;
        y += .021*cos(3.8*x+t+4.*d) + .022*sin(cur-.87*reach)*d;
        y -= roll*(.15+.08*sin(4.*x+t));
        return vec3(x, y, .13+.65*d*d+.04*seed.w);
    }

    // The inshore edge curls back on itself. Out on the bank each rank
    // splits off into smaller travelling eddies.
    float a = angle - reach*(.38+.16*bank);
    float d = bank + reach*(.043+.024*sin(3.*angle+flow));
    float fan = smoothstep(.06,.61,d);
    float comb = a*4.75 + 9.6*d - 1.07*flow;
    float arc = a + roll*(.79*a+.98-.88*d+.68*sin(1.42*uTide.y)+.29*cos(comb*.43));
    vec2 center = mix(vec2(-.417+.039*sin(.61*t),.091+.016*cos(.76*t)),
                      vec2(.092*sin(1.19*t),.056*cos(.97*t)),roll);
    float lip = smoothstep(.12,1.41,a);
    vec2 radius = vec2(.411+.089*d, .21+d*(.068+.238*lip));
    radius = mix(radius, vec2(.287,.202)+vec2(.88,.72)*d,roll);
    radius += (.01+.027*fan)*sin(2.65*a+5.1*d-.84*flow);
    radius += .046*roll*fan*sin(3.6*a-16.*d+.92*flow);
    radius += ripple*(1.-.59*q);
    vec2 p = center + radius*vec2(cos(arc),sin(arc));
    p.x += (1.-roll)*(1.25*d + fan*(.177*sin(comb)+.085*sin(2.4*a-12.*d+t)));
    // The lip curls down over the hollow, but the ranks behind it stand up.
    float tuft = smoothstep(.015,.21,bank)*(1.-smoothstep(.37,.86,bank));
    p += (1.-roll)*lip*tuft*vec2(-.135*reach,.083-.15*reach);
    p.y += lip*(lift+.041*sin(17.*d+3.2*a-1.21*flow))*(1.-.71*roll);
    p.y += .024*fan*sin(3.7*a+10.*d+1.08*t);
    p.y += min(0.,a+1.57)*.113*(1.-roll);
    p += (1.-q)*(.012+.019*lip)*vec2(seed.z-.5,seed.w-.5);
    float shallow = .11*(seed.w-.5) + .089*lip*sin(10.*d-1.2*t);
    return vec3(p, shallow - .14*fan - .095*q + roll*(.43*d-.09));
}

void main() {
    t = uPhase.x;
    flow = uPhase.y;
    roll = uPhase.z;
    seed = roots(uint(gl_InstanceID));
    // Paint from the deep bank towards the crest, then across the near floor.
    float id = float(gl_InstanceID);
    bool floorRow = gl_InstanceID >= 12800;
    bool lip = gl_InstanceID >= 10100;
    bank = gl_InstanceID < 7900 ? 1.17*(7900.-id)/6500. : (lip ? .48 : .145)*seed.y*seed.y;
    if (floorRow) bank = (id-12800.)/1600.;
    angle = mix(lip ? .94 : -1.83, 1.88, seed.x);
    angle += .082*sin(2.7*angle-1.11*flow+3.*bank) + .044*cos(8.3*bank-1.9*t);
    float lane = 16.*bank+4.4*angle;
    // A hat walks the specular band along the tips without turning the field up.
    float glint = sin(3.5*lane-4.8*flow+3.1*uTide.x);
    angle += .019*uTide.x*glint;
    vec4 front = (uStrokes - (.19+.081*angle+.5*bank))*13.;
    float pulse = dot(exp2(-front*front),vec4(1.));
    lift = -.012 + uTide.z*(.072*uPhase.w + .031*pulse);
    ripple = .01*sin(lane-2.6*flow) + .005*cos(2.2*lane+1.9*t);
    ripple += .015*pulse*uTide.z;

    bool pin = position.x > .5;
    float q = pin ? 0. : .5-position.x;
    mat4 lens = projectionMatrix*modelViewMatrix;
    vec4 p = lens*vec4(strand(q),1.);
    float nearBlur = floorRow ? smoothstep(.83,1.,bank) : 0.;
    float blur = gl_InstanceID < 1400 ? .93 : nearBlur;
    float scatter = nearBlur*nearBlur;
    float crest = smoothstep(.5,1.58,angle);
    float rim = exp2(-10.*bank);
    float light = .61 + .62*rim + crest*(.58+.24*rim);
    float shine = .295 + .31*rim + .23*crest;
    if (floorRow) {
        light = .88;
        shine = .185;
    }
    if (gl_InstanceID < 1400) {
        light = .24;
        shine = .057;
    }
    float fleck = fract(17.91*seed.z+31.*seed.w);
    light *= (.32+.85*fleck)*(.93+.24*glint);
    // A travelling reflection follows neighbouring strands. Leave dark cuts
    // between bundles and give each shaft a different amount of polish.
    float band = 63.*bank+2.1*angle-.78*flow+1.6*sin(13.*bank+.83*t);
    shine *= (.17+1.34*seed.w)*(.91+.59*sin(band));
    vLight = vec4(light,shine,blur,float(pin));
    vec2 shift;
    if (pin) {
        vLocal = 2.*(position.xy-vec2(1.5,0.));
        float radius = 1.77 + 1.19*seed.z + .91*crest + 36.*scatter + blur;
        shift = vLocal*max(1.15,radius*uRes.y/1080.);
    } else {
        vLocal = vec2(1.-q,2.*position.y);
        vec4 prev = lens*vec4(strand(q+.014),1.);
        vec2 dir = (p.xy/p.w-prev.xy/prev.w)*uRes;
        vec2 normal = vec2(-dir.y,dir.x)/max(.00001,length(dir));
        float width = 1.61+1.04*seed.z+.51*blur+17.*scatter;
        shift = normal*vLocal.y*max(.88,width*uRes.y/1080.);
    }
    p.xy += 2.*shift*p.w/uRes;
    gl_Position = p;
}
