// Displacement of indexed, instanced Three meshes, in bell radii. All
// attachments use the same parametric rim and travel on the same current.
uniform mat4 modelViewMatrix, projectionMatrix;
uniform vec4 uStrokes;
uniform float uSnare, uSegments;
in vec2 uv;
out vec3 vP, vN;
out vec4 vUv;
out vec3 vTint;

float R, H, thrust;
const float cells = 228.;

float contraction(float delay) {
    vec4 t = uStrokes - delay;
    vec4 tau = max(vec4(0.), t);
    vec4 wave = sin(.63 + 22.*tau)*exp(-8.9*tau)*smoothstep(vec4(-.052),vec4(.0),t);
    return clamp(dot(wave,vec4(1.)),-.54,1.)*uStroke;
}

float ribs(float a) {
    return a*28. + 1.35*sin(3.*a+.52*uFlow) + .61*sin(7.*a-uFlow);
}

vec3 cap(float a, float v) {
    float phi = min(v/.86,1.)*PI*.5;
    float curl = max(v-.86,0.)*30.;
    float r = R*sin(phi) - .059*(1.-cos(curl));
    float y = H*cos(phi) + .054 - .062*sin(curl);
    float folds = ribs(a);
    float lip = smoothstep(.58,.925,v);
    float k = sin(4.*a+uFlow*.77+1.7*v);
    float fan = cos(7.*a+.7*sin(v*4.+uClock));
    // The contracted muscle curls inwards as the thin margin floats free.
    r *= 1.+ .031*k + .03*fan*sin(PI*v) - .023*lip*cos(folds);
    r += .011*sin(14.*a + 1.6*v - .43*uFlow)*sin(PI*v);
    y += lip*(.052*k + .014*fan + .026*cos(folds)+.015*sin(2.*a-.51*uFlow));
    y += sin(phi)*(.022*cos(6.*a+uFlow) + .074*thrust*lip);
    y += .021*uSnare*lip*sin(3.*folds+uFlow);
    return vec3(r*cos(a),y,r*sin(a));
}

vec3 lining(float a, float v) {
    vec3 start = vec3(.085*cos(a),.36,.085*sin(a));
    vec3 p = mix(start,cap(a,.964),v);
    float flute = .059*cos(ribs(a)+4.*v+.9*uFlow)+.019*sin(56.*a-6.*v+uFlow);
    p.y -= sin(PI*v)*(.33+flute+.084*uOpen);
    return p;
}

vec3 heart() {
    return vec3(.098+.032*sin(.9*uClock),.59+.08*thrust-.052*uOpen,.06*cos(.84*uClock));
}

vec3 petal(float a, float v, float id) {
    float phi = PI*v, b = id*2.4 - .41*uClock + 1.75*v;
    float r = (.052+.022*hash(id))*(1.+.3*cos(a*6.+phi*7.-uFlow))*sin(phi);
    vec3 p = vec3(r*cos(a),.151*cos(phi),r*sin(a));
    p.xy = rot(.47*sin(3.*a+uFlow+phi*2.))*p.xy;
    p.x += .072+.026*sin(phi*6.-uFlow);
    p.xy = rot(b)*p.xy;
    p.z += .079*cos(id*3.+phi);
    return heart()+p*(.82+.126*uPressure+.118*thrust);
}

vec3 current(float t, float group) {
    float f = 1.-exp(-7.*t);
    float s = t*8.7 - .91*uFlow;
    float wake = contraction(1.22*t+.037);
    float fan = (.6+.55*uWake)*f;
    vec3 p = vec3(-4.66*t*(.22+.78*smoothstep(-.05,.83,t)),
                  -.93*f-1.08*t, -.15*f-.74*uWake*t);
    p.x -= .121*f*(1.+sin(s+group)*.7 + wake);
    p.y += f*(.083+.14*uTide)*sin(s+.36*sin(group))
         + fan*(.33*cos(group)+.09*cos(s*1.7-group)+.12*wake);
    p.z += fan*(.3*sin(group+s*.71)+.29*cos(s-.83*group));
    return p;
}

// The scalloped selvage has more material than the midline. It flutes at
// three wavelengths while the long oral lobes braid about the jet.
vec3 arm(float t, float side, float id) {
    float g = 2.4*id+.49;
    float jet = 1.-exp(-5.*t);
    float s = g+17.*t-1.17*uFlow;
    vec3 p = current(t,g);
    float root = smoothstep(.0,.12,t);
    vec3 mouth = mix(heart()-vec3(.0,.082,.0),vec3(.146*cos(g),.34,.165*sin(g)),root);
    p += (1.-jet)*mouth;
    p.z += (.16*(id-2.5)+.113*sin(s*.61))*jet;
    float twist = g + .93*sin(.77*s) + .51*sin(.35*s);
    float phase = s*2.9+1.27*sin(1.92*s)+.97*side;
    float curl = side*side*(.46+.48*uTide+.34*uWake)*root;
    float width = (.111+.054*jet+.028*cos(s)+.016*uPressure)*(1.+.21*sin(g))*root;
    float x = side*(1.+.26*sin(phase))+ .29*sin(1.5*s);
    float y = .6*sin(3.*side+.8*s) + curl*(.65*cos(phase)
        + .23*sin(phase*2.8+4.*side) + .095*cos(phase*5.1-5.*side));
    vec2 foil = rot(twist)*vec2(x,y)*width;
    p.xy += rot(-1.23*(1.-jet))*vec2(.065*curl*sin(phase),foil.x);
    p.z += foil.y + .016*uSnare*sin(4.*phase)*curl;
    return p;
}

vec3 strand(float t, float id) {
    float a = id*2.39996+.59;
    float g = TAU*hash(floor(.5*id)+8.);
    float phase = 13.*t-.86*uFlow+id;
    float f = 1.-exp(-3.2*t);
    vec3 base = id<8. ? vec3(.23*cos(a),.23,.198*sin(a)) : cap(a,.929);
    vec3 p = current(t,g);
    p += base*(1.-f);
    float radial = cos(a);
    p.y += f*(.25*cos(1.3*id)+.14*sin(g+7.*t+1.1*uClock)
        + .09*sin(1.29*phase)+.12*uWake*cos(9.*t+id*.26));
    p.x += .35*radial*t*exp(1.-2.63*t)+.12*f*sin(phase);
    p.y += smoothstep(.27,.98,-radial)*(.37+.16*sin(id))*sin(min(t*2.9,1.)*1.63);
    p.z += (.49+.19*uWake)*f*sin(a-.25*uFlow+4.*t);
    return p;
}

vec4 project(vec3 p) { return projectionMatrix*modelViewMatrix*vec4(p,1.); }

void filament(float id) {
    float t = uv.x, seed = hash(id+41.);
    vec3 p = strand(t,id);
    vec4 clip = project(p);
    vec4 next = project(strand(t+.001,id));
    vec2 slope = uRes*(next.xy/next.w-clip.xy/clip.w);
    vec2 perp = vec2(-slope.y,slope.x)/max(.00001,length(slope));
    float focus = clamp(4.36/max(1.,clip.w),.4,1.45);
    float px = (id<27. ? .81+seed : .38+.65*seed)*uRes.y/950.*focus;
    clip.xy += (2.*uv.y-1.)*perp*(1.+px)*clip.w/uRes;
    gl_Position = clip;
    float hot = pulse(t,.12*(hash(id+32.)-.5))*uOpen;
    float glow = id<27. ? .36+.57*hot : .036+.126*seed*seed;
    vTint = mix(pearl,blue,.23+.53*hot)*glow*focus;
    vUv = vec4(t,uv.y,px,seed);
}

void pulses(float i) {
    float id = floor(i/cells);
    float seed = hash(id+32.), j = hash(i+31.);
    float t = (mod(i,cells) + .63*j)/cells;
    float phase = 7.3*t - uFlow*(.66+.42*seed)+id*.58+.035*uFlutter*sin(id);
    float cluster = gauss(8.1*(fract(phase)-.5));
    float crest = pulse(t,.12*(seed-.5));
    float hot = cluster*(.48+.56*uOpen)*(.24+.81*j)+.68*uOpen*crest;
    // The near-camera curls can span many pixels. Place each cell on the
    // actual line segment, including when the tile uses a coarser grid.
    float knot = floor(t*uSegments)/uSegments;
    vec3 p = mix(strand(knot,id),strand(knot+1./uSegments,id),fract(t*uSegments));
    gl_Position = project(p);
    float focus = clamp(4.36/max(1.,gl_Position.w),.48,1.4);
    gl_PointSize = max(1.,(1.35+(3.6+4.7*j)*hot)*uRes.y/952.*focus);
    vTint = ice*(1.03+1.63*hot)*hot*smoothstep(.0,.065,t)*(1.-smoothstep(.72,1.,t))*focus;
    vUv = vec4(.05,seed,0.,0.);
}

void plankton(float id) {
    float x = hash(id+782.), y = hash(id+72.), z = hash(id+278.);
    float age = fract(y+.106*uFlow);
    vec3 p;
    float d, glow, blur;
    if (uPart==9) {
        p = vec3((fract(x-.013*uClock)-.64)*5.,(fract(y+uClock*.025)-.61)*3.,1.1+1.69*z);
        p.x += .19*sin(4.*p.y+.7*uClock);
        d = 4.+62.*sq(sq(z));
        glow = .097+.196*hash(id+12.);
        blur = .42+.53*z;
    } else if (x<.61) {
        float a = 1.78+2.95*age;
        float swirl = 17.*x+13.*age-.86*uFlow;
        float r = 1.08+.33*uWake+(.12+.27*age)*(z-.5)+.111*sin(swirl);
        p = vec3(-.38+r*cos(a), .12+.68*sin(a)-.27*age, 1.14*(z-.5));
        p.y += .09*sin(swirl*1.61)+(.061+.26*age)*(z-.5)*cos(swirl);
        d = .94+2.97*sq(hash(id+378.));
        glow = (.23+.75*uWake)*sin(PI*age)*(.21+.75*z)*(1.-smoothstep(.41,.8,age));
        blur = .2;
    } else {
        p = vec3((fract(x*2.65-.035*uClock)-.69)*7.6, (y-.64)*4.2, z*4.-2.6);
        p.y += .11*sin(id+.44*uClock+p.x)+.034*uFlutter*sin(id);
        d = .83+3.2*sq(hash(id+55.));
        glow = .035+.23*hash(id+748.);
        blur = .29+.32*abs(p.z);
    }
    gl_Position = project(p);
    gl_PointSize = max(1.,d*uRes.y/928.);
    vTint = pearl*glow*min(1.,d*uRes.y/942.);
    vUv = vec4(blur,x,.0,.0);
}

vec3 surface(float u, float v, float id) {
    if (uPart==3) return lining(TAU*u,v);
    if (uPart==5) return arm(u,2.*v-1.,id);
    if (uPart==7) return petal(TAU*u,v,id);
    return cap(TAU*u,v);
}

void main(){
    vP = vN = vTint = vec3(.0);
    vUv = vec4(.0);
    if (uPart==0) { gl_Position = vec4(uv*2.-1.,.99,1.); return; }
    float i = float(gl_VertexID), id = float(gl_InstanceID);
    thrust = contraction(.0);
    float breathe = sin(2.4*uFlow+.72*sin(uClock));
    R = .964+.083*uOpen+.047*breathe-.139*thrust+.029*uPressure;
    H = .881-.108*uOpen-.043*breathe+.079*thrust;
    if (uPart==1 || uPart==9) { plankton(i); return; }
    if (uPart==6) { pulses(i); return; }
    if (uPart==4) { filament(id); return; }
    float u = uv.x, v = uv.y;
    if (uPart==2 || uPart==8) v = v<.75 ? v*(.86/.75) : .86+.56*(v-.75);
    vec3 p = surface(u,v,id);
    vec3 du = surface(u+.00023,v,id)-p;
    vec3 dv = surface(u,v+.00063,id)-p;
    vec3 n = cross(du,dv);
    vN = mat3(modelViewMatrix)*n*inversesqrt(max(dot(n,n),1e-20));
    vUv = vec4(u,v,id,ribs(TAU*u));
    // The original glass shader measures distances from the lens in its own units.
    float scale = 3.636/length(modelViewMatrix[3].xyz);
    vP = scale*mat3(modelViewMatrix)*p;
    if (uPart==5) {
        // Preserve the eye direction, but keep the silk's thickness in the
        // material's shading range even as an arm passes very near the lens.
        vec3 eye = vec3(0.,0.,3.636);
        float z = clamp(.33*vP.z-.3,-.62,.24);
        vP = eye+(vP-eye)*(eye.z-z)/max(.001,eye.z-vP.z);
    }
    if (uPart==8) vTint = scale*mat3(modelViewMatrix)*heart();
    gl_Position = project(p);
}
