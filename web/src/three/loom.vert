precision highp float;
precision highp int;
uniform mat4 modelViewMatrix, projectionMatrix;
uniform float uFlow, uOpen, uWave, uPressure, uStroke, uTide, uSnare, uHeight, uEnds;
uniform vec4 uStrokes;
uniform int uPart;
in vec3 position, normal;
in vec2 uv;
out vec3 vP, vN, vLocal;
out vec4 vSilk;
out float vSeed;

float hash(float x) {
    vec3 p = fract(x*vec3(.1031,.11369,.13787));
    p += dot(p,p.yzx+19.19);
    return fract((p.x+p.y)*p.z);
}

float stroke(float lag) {
    vec4 age = uStrokes-lag;
    vec4 t = clamp(age,0.,1.);
    vec4 impulse = cos(21.*t)*exp(-9.*t)*smoothstep(vec4(-.057),vec4(0.),age);
    return uStroke*clamp(dot(impulse,vec4(1.)),-.5,1.);
}

// Each blade carries two eyes, on opposing banks of the cam.
vec3 shaft(float i) {
    float d = 1.40 + .50*i;
    float travel = .033*sin(2.8*uFlow) + .155*stroke(0.);
    return vec3(-1.42-.087*d, .084*d + (mod(i,2.)-.5)*2.*travel,-d);
}

// A strip of silk turns over a high shoulder and doubles back into a dark
// train. s and v stay on the material even when the weft separates.
vec3 cloth(float s, float v) {
    float under = max(0.,s-1.);
    float u = min(s,1.);
    float bend = smoothstep(.25,1.,u);
    float peak = smoothstep(.025,.27,v);
    float lip = 1.-smoothstep(.035,.355,v);
    float base = smoothstep(.51,.97,v);
    float arch = sin(3.141593*bend);
    float ripple = sin(8.*s-4.*v-1.64*uFlow);
    float fold = v*31. - s*3. + .67*ripple + .48*sin(1.42*uFlow + v*9.);
    float rib = sin(fold) + .35*sin(fold*2.+1.) + .21*sin(3.7*fold+s);
    float kick = stroke(.16+.53*s);
    float roll = uTide*(.038*ripple+.056*(uPressure-.3)*sin(6.*s-v*4.)+.021*kick);
    float d = 1.55/(.085+v+.28*u);
    float x0 = -.205-.195*v;
    float x1 = .19+.408*lip+.81*base;
    float x = mix(x0,x1,u) + .028*arch*(1.-lip-base);
    float y = .084-.645*v + (.266-.16*base-.125*peak)*bend;
    y += (.129*lip+.036)*arch - .019*sin(6.*u);
    y += u*(roll + .008*rib + .014*uSnare*sin(2.*fold)*exp2(-260.*(v-.38)*(v-.38)));
    x += u*(.006*rib+.024*sin(5.*v+.82*uFlow)+.021*kick);
    float z = .033*u*rib + .063*bend*sin(8.*v+uFlow);
    if (s>1.) {
        float sag = 1.-exp(-6.*under);
        x += under*(1.35-.16*lip) - .125*sin(6.*under);
        y -= (.217-.195*base)*sag+.043*under;
        y += .042*sag*rib+.05*sin(4.*under+v*4.+.85*uFlow)*sag;
        z -= under*.21;
    }
    return vec3(x,y,-1.+z)*d;
}

float rip(float u, float v) {
    float front = 1.16-1.05*uOpen+.041*sin(v*16.+uWave);
    return smoothstep(front,front+.26,u);
}

// The individual ends share a few travelling, curved streamlines. The carrier
// travels along the loom, so only the broken tips come all the way to the lens.
vec3 yarn(float u, float v, float seed, float tear) {
    vec3 p = cloth(u,v);
    float group = v*17. + .21*sin(6.*v+uFlow);
    float arc = uFlow*.97 - 5.1*u + group;
    float drive = tear*u;
    float push = .23+.19*sin(group+.47*uFlow) + .042*seed;
    vec3 sweep = vec3(.077*sin(arc)+.043*cos(group), .125*cos(arc)+.065*sin(group), push);
    sweep.xy += (seed-.5)*vec2(.038,.034)*sin(arc*.6+seed);
    return p + (-p.z)*sweep*drive;
}

vec3 warp(float k, float n) {
    float i = floor(n*.1);
    float strand = mod(n,10.);
    float high = step(6.,strand);
    float side = (strand-4.5)*.003;
    vec3 axis = shaft(i);
    vec3 eye = axis + vec3(side,mix(-.53,.53,high),0.);
    if (k<4.) return mix(eye+vec3(-6.,.65-high*1.3,.04-.09*i),eye-vec3(0.,0.,.02),k*.25);
    if (k<=6.) return eye + vec3(0.,0.,(k-5.)*.022);
    vec3 start = axis + vec3(.019+side,-.53+side,.039);
    if (k<8.) return mix(eye+vec3(0.,0.,.022),start,(k-6.)*.5);
    float v = clamp(1.55/(-axis.z+.048*(strand-4.5))-.085,0.,1.);
    float t = (k-8.)/16.;
    vec3 p = mix(start,cloth(0.,v),t*1.43);
    p.y += sin(t*4.49)*(.048*stroke(.16*t)+.002*sin(11.*t+uFlow*3.+n));
    // Continue the taut yarn deep into the satin instead of cutting at a join.
    float join = max(0.,t-.68)*1.14;
    vec3 woven = cloth(join,v);
    return mix(p,woven,smoothstep(.57,.89,t));
}

vec3 fly(float t, float n, float r) {
    float f = hash(n+73.);
    if (n<5.) {
        float wave = sin(3.7*t+.66*uFlow+n*.4);
        return vec3(mix(-.85,.91,t),-.51+.07*wave+.10*f+.31*t,-.8+.31*sin(t*3.14)+.08*r);
    }
    float breakaway = smoothstep(.3,1.,uOpen);
    float v = .012+(.215+.39*breakaway)*f;
    float s = .79+t*(.57+.71*r);
    float split = .87+.116*hash(n+28.);
    float delta = s-split;
    float free = .5*(delta+sqrt(delta*delta+.0075));
    float u = s-free;
    vec3 p = yarn(u,v,r,rip(u,v));
    float sweep = 7.*f + uFlow*.81 + .4*r;
    float fan = sin(sweep+free*5.);
    vec3 direction = vec3(.53+.43*r,.39*fan-.31*f+.094*r,.21*cos(sweep));
    if (breakaway>0.) {
        float stream = sin(5.*f+uFlow*.55);
        float near = step(.74,r);
        direction.z += breakaway*(.45+.61*near);
        direction.xy += breakaway*vec2(-.37-.59*near,.34*stream+.074*r);
    }
    return p + direction*free*(-p.z);
}

vec3 view(vec3 p) { return (modelViewMatrix*vec4(p,1.)).xyz; }

void main() {
    float n = float(gl_InstanceID);
    float seed = hash(n+3.5);
    float s = uv.x, edge = uv.y*2.-1.;
    vSeed = seed;
    vLocal = position;
    vSilk = vec4(s,uv.y,0.,edge);
    vN = mat3(modelViewMatrix)*normal;
    if (uPart<4 || uPart==8) {
        vec3 axis = shaft(n);
        if (uPart>0) axis.y = -.084*axis.z+1.02;
        if (uPart==2) axis += vec3(.1,0.,0.);
        if (uPart==8) axis.y -= .159;
        if (uPart==3) {
            axis = vec3(-2.17,2.06,-10.);
            axis += position.z*vec3(.087,-.084,0.);
        }
        vP = view(axis+position);
    } else if (uPart==4) {
        float v = .178+.822*uv.y;
        vSilk = vec4(1.+s,v,0.,0.);
        vP = view(cloth(1.+s,v));
    } else {
        vec3 a,b;
        float radius;
        if (uPart==5) {
            float v = (n+.5)/uEnds;
            float tear = rip(s,v);
            a = view(yarn(s,v,seed,tear));
            b = view(yarn(s+.002,v,seed,rip(s+.002,v)));
            vP = view(cloth(s,(n+uv.y)/uEnds));
            vSilk = vec4(s,v + edge*.5/uEnds,tear,edge);
            radius = .00045+.00115*seed;
        } else if (uPart==6) {
            a = view(warp(s*24.,n));
            b = view(warp(s*24.+.008,n));
            radius = .0025+.0012*seed;
        } else {
            a = view(fly(s,n,seed));
            b = view(fly(s+.001,n,seed));
            radius = n<5. ? .0021 : (.00069+.00151*seed)*(1.-s*s);
        }
        vec2 dir = b.xy*a.z-a.xy*b.z;
        vec2 ortho = vec2(-dir.y,dir.x)*inversesqrt(max(dot(dir,dir),1.e-18));
        float px = max(.0,-a.z)/(uHeight*projectionMatrix[1][1]);
        float extent = uPart==6 ? radius : min(radius,px*(uPart==7 ? 5. : 2.6));
        vec3 strip = a + vec3(ortho*edge*(extent+1.21*px),0.);
        if (uPart==5) vP = mix(vP,strip,vSilk.z);
        else vP = strip;
        vN = normalize(b-a+vec3(0.,0.,1.e-8));
    }
    gl_Position = projectionMatrix*vec4(vP,1.);
}
