uniform int uSteps, uRows;
uniform vec4 uStrokes;
out vec3 vP, vN;
out vec4 vUv;
out vec3 vTint;

float radius, height, pump, pitch, bank, yaw, scale;
vec2 centre;

float recoil(float delay){
    vec4 age = uStrokes - delay;
    vec4 x = max(vec4(0.), age);
    vec4 pulseAge = sin(.83+21.*x)*exp(-8.4*x)*smoothstep(vec4(-.036),vec4(0.),age);
    return clamp(dot(pulseAge, vec4(1.)),-.6,1.) * uStroke;
}

void pose(){
    pump = recoil(0.);
    float breath = sin(2.4*uFlow + .5*sin(uClock));
    radius = .382 + .074*uOpen - .057*pump + .012*breath + .012*uPressure;
    height = .362 - .039*uOpen + .015*pump - .014*breath;
    pitch = .246 + .071*uOpen + .04*sin(.79*uClock) - .038*pump;
    bank = -.246 + .091*uOpen + .059*cos(.54*uClock + 1.) - .029*pump;
    yaw = .11*sin(.45*uClock) + .05*cos(.74*uClock);
    float aspect = uRes.x/uRes.y;
    scale = min(1.,aspect/1.67);
    centre = vec2(aspect*(.144 + .041*uOpen) + .023*sin(.56*uClock),
        .014 + .048*uOpen + .014*sin(.95*uClock) + .007*pump) * vec2(1.,scale);
}

vec4 project(vec3 p){
    float w = 1.-p.z*.275;
    vec2 xy = centre*w + p.xy*scale;
    return vec4(xy*2.*vec2(uRes.y/uRes.x,1.),0.,w);
}

vec3 orient(vec3 p) {
    p.yz = rot(-pitch)*p.yz;
    p.xz = rot(yaw)*p.xz;
    p.xy = rot(bank)*p.xy;
    return p;
}

float flutes(float a) {
    return 36.*a + .78*sin(5.*a+.76*uFlow) + .53*sin(9.*a);
}

// A muscular dome ends in a rolled, scalloped lip. The lower surface folds
// back inside the bell. Its outer edge and each tentacle root share one seam.
vec3 bell(float a,float v){
    float r, h;
    if (v <= .86) {
        float b = v*(.5*PI/.86);
        r = radius*sin(b);
        h = height*cos(b)+.026;
    } else {
        float b = (v-.86)*3.85/.14;
        r = radius-.022*(1.-cos(b));
        h = .026-.026*sin(b);
    }
    float l = flutes(a);
    float f = smoothstep(.24,.97,v), lip = smoothstep(.69,.95,v);
    h += f*(.009*sin(3.*a+1.2*uFlow)+.004*sin(7.*a-uFlow)) + lip*.007*cos(l);
    r *= 1.+.021*sin(3.*a+.64*uFlow+v)+.012*cos(7.*a-v*2.-uFlow);
    r += f*(.007*cos(12.*a+sin(v*5.-uFlow))-.004*cos(l)) - lip*.003*cos(l);
    return orient(vec3(r*cos(a),h,r*sin(a)));
}

vec3 lining(float a, float t){
    vec3 edge = bell(a,.975);
    vec3 root = orient(vec3(.046*cos(a),.121,.046*sin(a)));
    vec3 p = mix(root,edge,t);
    p.y -= sin(PI*t)*(.089+.012*cos(26.*a-2.*t+uFlow)+.006*sin(61.*a+7.*t));
    return p;
}

vec3 core(){
    return orient(vec3(.05,.22+.19*pitch,.022));
}

vec3 organ(float a, float v, float id){
    float b = PI*v, s = sin(b), h = cos(b);
    float r = (.019+.015*hash(21.+id))*(1.+.18*sin(7.*a+8.*b+uFlow)
        +.15*cos(3.*a+13.*b-1.1*uFlow));
    vec3 p = vec3(r*s*cos(a),.053*h,.68*r*s*sin(a));
    p.xy = rot(.39*sin(3.*a+b*2.+uFlow))*p.xy;
    p.x += .026+.011*sin(7.*b+.52*uFlow);
    p.xy = rot(id*2.4+.39*sin(.86*uClock)+.7*b)*p.xy;
    p.z += .018*sin(3.*id+2.*b);
    p *= .8 + .11*uPressure + .1*pump;
    return core()+orient(p);
}

// Flow accelerates as the appendages bend out of the jet. The same wave
// arrives progressively later at the mouth, the arm folds and the stingers.
vec3 tow(float t,float group,float id){
    float bend = 1.-exp(-6.3*t);
    float roll = t*8.2-uFlow;
    float second = .9*sin(2.2*group+roll*1.91);
    float fan = (.63+.5*uWake)*bend;
    float whip = recoil(t*1.12+.04);
    float x = -t*(.48+1.27*smoothstep(-.25,.82,t)) - .069*bend;
    float y = -.321*bend-.177*t;
    y += fan*(.155*cos(group)+.06*sin(roll+group)+.047*second)*(.53+.47*uTide);
    y += (.029+.064*uTide)*bend*sin(.71*roll+.86*sin(group));
    y += fan*(.044*whip+.022*sin(id+16.*t-.66*uFlow));
    x += bend*(.064*cos(roll+id)+.035*whip);
    float z = fan*(.16*sin(group+.82*roll)+.06*cos(roll+id));
    return vec3(x,y,z);
}

vec3 arm(float t,float side,float id){
    float g = 2.42*id+.53;
    vec3 p = tow(t,g,g);
    float flex = 19.*t+g-1.14*uFlow;
    float phase = 54.*t + 1.2*sin(2.*flex) + 3.*g - 2.3*uFlow;
    float curly = (.55+.42*uTide+.25*uWake)*side*side;
    float spread = .055+.019*smoothstep(.05,.42,t)+.012*sin(flex);
    float twist = g + 1.34*sin(flex*.66)+.12*sin(phase);
    // Pleat the cloth in the length direction and roll the free edges.
    float lobe = side*(1.+.23*sin(phase+2.*side)) + .25*sin(2.*flex);
    float fold = .55*sin(side*3.+flex) + curly*(.47*cos(phase+side)
        +.18*sin(2.8*phase+6.*side)+.062*cos(6.*phase+side));
    vec2 foil = rot(twist)*vec2(lobe,fold)*spread;
    vec3 root = orient(vec3(.074*cos(g),.134,.096*sin(g)));
    p += root*exp(-3.*t);
    p.xy += rot(-1.24*exp(-4.*t))*vec2(.028*curly*cos(phase+side), foil.x);
    p.z += foil.y + .069*(id-2.)*smoothstep(0.,.32,t);
    return p;
}


// Fine threads share large eddies in small bundles, then separate at their tips.
vec3 thread(float t,float id){
    float a = 2.4*(id+1.)+.13*uClock;
    vec3 root = bell(a,.92);
    float group = 6.28*hash(floor(id*.51)+5.);
    vec3 p = tow(t,group,id);
    float wave = 12.*t-.91*uFlow+id;
    float fade = exp(-3.6*t);
    float outer = cos(a);
    p += root*fade;
    if (id < 8.) {
        vec3 mouth = orient(vec3(.076*cos(a),.096,.089*sin(a)));
        p += (mouth-root)*fade;
    }
    p.xy += vec2(.14*outer,-.15*max(outer,0.))*t*exp(1.-3.45*t);
    p.y += (1.-fade)*(.089*cos(id*1.4) + .031*sin(1.2*wave)
        + .066*sin(group+1.6*uClock+t*5.) + .051*uWake*cos(9.*t+id*.26));
    p.z += .14*(1.-fade)*sin(a-.34*uFlow+3.*t);
    p.y += smoothstep(.34,.94,-outer)*(.18+.074*sin(id))*sin(min(t*2.3,1.)*1.72);
    return p;
}

void life(float id){
    float seed = hash(id+23.);
    float k = hash(id+533.);
    float j = hash(id+144.);
    float d, light, blur;
    vec3 p;
    if(uPart == 9) {
        p = vec3((fract(seed-.008*uClock)-.65)*uRes.x/uRes.y, -.87+.99*fract(k+uClock*.023), .63+1.4*j);
        p.x += .088*sin(7.*p.y+.9*uClock);
        blur = .35+.65*j;
        d = mix(3.,69.,j*j*j*j);
        light = .11+.27*hash(id+67.);
    } else if (seed < .62){
        // The shear layer shed by the bell curls backwards into a toroidal wake.
        float age = fract(k+.134*uFlow+.009*uFlutter);
        float a = 1.77+2.75*age;
        float swirl = 13.*seed+11.*age-.9*uFlow;
        float ring = .47+.162*uWake+(.033+.12*age)*(j-.5)+.036*sin(swirl);
        p = vec3(-.096+ring*cos(a), .028+.278*sin(a)-.067*age, .38*(j-.5));
        p.y += (.025+.09*age)*(j-.5)*cos(swirl)+.014*sin(swirl*2.+a);
        p.y += .024*sin(9.*age+.76*uFlow)+.026*(seed-.31);
        d = .88+2.88*sq(hash(id+641.));
        light = (.11+.81*uWake)*sin(PI*age)*(.23+.77*j)*(1.-smoothstep(.38,.8,age));
        blur = .22;
    } else {
        float span = uRes.x/uRes.y;
        float drift = fract(k+.026*uClock);
        p = vec3((drift-.67)*span*1.6,(j-.64)*1.39,hash(781.+id)*2.-1.42);
        p.y += .064*sin(id+.48*uClock+drift*5.) + .01*uFlutter*sin(id);
        d = .65+3.35*sq(hash(62.+id));
        light = (.035+.29*hash(id+926.))*sin(PI*drift);
        blur = .24+abs(p.z)*.42;
    }
    gl_Position = project(p);
    gl_PointSize = max(1.,d*uRes.y/920.);
    vTint = pearl*light*min(1.,d*uRes.y/900.);
    vUv = vec4(blur,seed,0.,0.);
}


// Pearls ride on the same curves as the stinging cells.
void bead(){
    float id = float(gl_VertexID/260);
    float i = float(gl_VertexID%260);
    float seed = hash(id+32.);
    float j = hash(float(gl_VertexID)+31.);
    float t = (i + .56*j)/260.;
    float segment = 8.*t - uFlow*(.77+.4*seed) + id*.58;
    float train = gauss(7.4*(fract(segment)-.5));
    float crest = pulse(t,.11*(seed-.5));
    float hot = train*(.39+.61*uOpen)*(.19+.8*j) + .6*uOpen*crest;
    vec3 p = thread(t,id);
    gl_Position = project(p);
    gl_PointSize = max(1.,(1.+(3.+4.8*j)*hot)*uRes.y/930.);
    vTint = ice*(.98+1.44*hot)*hot*smoothstep(0.,.08,t);
    vUv = vec4(.05,seed,0.,0.);
}

void filament(float t, float side, float id){
    float k = hash(id+63.);
    vec3 p = thread(t,id);
    vec4 clip = project(p);
    vec4 next = project(thread(t+.001,id));
    vec2 slope = uRes*(next.xy/next.w-clip.xy/clip.w);
    vec2 perp = vec2(-slope.y,slope.x)/max(1e-5,length(slope));
    float width = id<23. ? .89+k : .44+.5*k;
    float px = width*uRes.y/930.;
    clip.xy += (side*2.-1.)*perp*(1.+px)/uRes*clip.w;
    gl_Position = clip;
    float hot = pulse(t,.11*(hash(id+32.)-.5));
    float glow = id<23. ? .4+.44*hot*uOpen : .025+.115*k*k;
    vTint = mix(pearl,blue,.27+.42*uOpen*hot)*glow*(.86+.43*p.z);
    vUv = vec4(t,side,px,k);
}

vec3 surface(float u, float v, float id){
    if (uPart == 3) return lining(TAU*u,v);
    if (uPart == 5) return arm(u,2.*v-1.,id);
    if (uPart == 7) return organ(TAU*u,v,id);
    return bell(TAU*u,v);
}

void main(){
    vTint = vP = vN = vec3(0.);
    vUv = vec4(0.);
    if (uPart == 0) {
        gl_Position = vec4(float(gl_VertexID&1)*2.-1.,float(gl_VertexID>>1)*2.-1.,0.,1.);
        return;
    }
    pose();
    if (uPart == 1 || uPart == 9){ life(float(gl_VertexID)); return; }
    if (uPart == 6){ bead(); return; }
    float u = float(gl_VertexID/2)/float(uSteps);
    float side = float(gl_VertexID&1);
    if (uPart == 4){ filament(u,side,float(gl_InstanceID)); return; }
    float v = (float(gl_InstanceID%uRows)+side)/float(uRows);
    // Spend a quarter of the rows on the much tighter rolled lip.
    if (uPart==2 || uPart==8) v = v<.75 ? v*(.86/.75) : .86+.56*(v-.75);
    float id = float(gl_InstanceID/uRows);
    vP = surface(u,v,id);
    vec3 du = surface(u+.00027,v,id)-vP;
    vec3 dv = surface(u,v+.00073,id)-vP;
    vec3 n = cross(du,dv);
    vN = n*inversesqrt(max(dot(n,n),1e-20));
    vUv = vec4(u,v,id,flutes(TAU*u));
    if (uPart==8) vTint = core();
    gl_Position = project(vP);
}
