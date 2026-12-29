precision highp float;
precision highp int;
uniform mat4 viewMatrix, projectionMatrix;
uniform vec3 cameraPosition, uShift, uSide;
uniform highp sampler2D uPos, uVel, uNrm;
uniform sampler2D uShade;
uniform ivec2 uGrid;
uniform int uSkip;
uniform vec4 uPlace, uA[LIMBS], uB[LIMBS];
uniform float uLeaf, uEdge, uFacing, uWave, uTick, uFlutter, uMirror, uShutter, uForce, uEcho, uDense, uKicks[4], uBare;
in vec3 position;
out vec2 vUv;
out vec3 vN, vP;
out float vLight, vLine, vDepth, vWet;

mat3 lamp() {
    vec3 x = normalize(cross(vec3(.11,.99,.07),uKey));
    return mat3(x,cross(uKey,x),uKey);
}

void main() {
    #ifdef SHADE
        int id = gl_VertexID;
    #else
        int id = gl_InstanceID*uSkip;
    #endif
    ivec2 at = ivec2(id%uGrid.x,id/uGrid.x);
    vec4 h = hash4(float(id)+1.);
    vec4 P = texelFetch(uPos,at,0), V = texelFetch(uVel,at,0), N = texelFetch(uNrm,at,0);
    vec3 p = P.xyz, vel = V.xyz, skin = normalize(N.xyz);
    float torn = V.w, aloft = smoothstep(SOIL+.02,SOIL+.5,p.y);

    // The floor falls away: a hard drop, the catch, one bounce. The crown follows the hips.
    float drop = 0.;
    for (int i=0; i<4; i++) {
        float a = max(0.,uKicks[i]-.03*h.x-.024*(p.y+1.2));
        drop += a/.07*exp(1.-a/.07)-.42*a/.19*exp(1.-a/.19);
    }
    p.y -= uForce*drop*aloft*(.86+.3*h.y);
    #ifdef ECHO
        p += uShift+vec3(0.,-.32*uEcho*uEcho*(.3+h.y),0.)+.05*uEcho*(h.xyz-.5);
    #endif
    vec3 body = p;
    mat3 L = lamp();
    vec3 q = body*L;
    #ifdef SHADE
        // Leaves above each of four planes, seen from the light. Edge-on leaves let it through.
        vec4 above = step(vec4(.95,.32,-.32,-.95),vec4(q.z));
        vec3 nn = normalize(skin+(h.xyz-.5)*(.5+1.6*torn));
        vN = above.xyz;
        vLight = above.w;
        vLine = .24*(.2+.8*abs(dot(nn,uKey)))*(1.-.6*uEdge);
        vUv = vec2(0.);
        vP = vec3(0.);
        vDepth = vWet = 0.;
        gl_Position = vec4(q.xy/1.95,0.,1.);
        gl_PointSize = 3.;
    #else
    vec3 world = uPlace.xyz+uPlace.w*p, view = normalize(cameraPosition-world);
    // Tension empties the body: every leaf slides round its bone to the contour, lies along it and trembles.
    vec3 brink = normalize(skin-view*dot(skin,view)+1e-4);
    vLine = uEdge*(1.-smoothstep(.1,.5,torn))*aloft;
    float nerve = fract(h.w*91.+floor(uDrift*52.)*.618)-.5;
    vec3 rim = p+(brink-skin)*length(N.xyz);
    float outer = 1.;
    if (uEdge>.01) for (int i=0; i<LIMBS; i++) {
        // Only the outer line counts: a leaf in front of or behind another limb goes out.
        if (uB[i].w<=0.) continue;
        vec3 a = rim-uA[i].xyz, d = uB[i].xyz-uA[i].xyz;
        a -= view*dot(a,view);
        d -= view*dot(d,view);
        float k = clamp(dot(a,d)/max(dot(d,d),1e-5),0.,1.);
        outer *= step(mix(uA[i].w,uB[i].w,k)*.9,length(a-d*k));
    }
    world += uPlace.w*vLine*(rim-p+brink*.014*nerve);

    // Shingles on the skin, free tumbling once torn off.
    vec3 n = normalize(skin+(h.xyz-.5)*(.55+.5*torn));
    vec3 down = vec3(.25*(h.x-.5),-1.,.25*(h.y-.5));
    vec3 t = normalize(down-n*dot(down,n)+1e-4), b = cross(n,t);
    float roll = P.w*(.6+h.z), tilt = P.w*(.5+h.w)+torn*6.28*h.x;
    float phase = 6.4*N.w-uWave+1.9*sin(2.3*p.x+1.9*p.z)+1.3*sin(4.7*p.y-3.9*p.x+1.), wave = uFacing*(1.-torn*.5)*sin(phase+.7*h.z);
    if (h.x<.075) wave += .74*floor(uTick+h.y*9.)+.5*uFlutter;
    float c = cos(wave+tilt*torn), s = sin(wave+tilt*torn);
    vec3 n1 = n*c+b*s;
    b = b*c-n*s;
    n = n1;
    c = cos(roll*torn);
    s = sin(roll*torn);
    vec3 t1 = t*c+b*s;
    b = b*c-t*s;
    t = t1;
    // A loose blade turns until only its rim faces the lens. The contour turns its face to it.
    n = normalize(mix(n,normalize(n-view*dot(n,view)+1e-4),uEdge*(1.-vLine)));
    n = normalize(mix(n,view+.3*(h.xyz-.5),vLine));
    t = mix(t,cross(view,brink),vLine);
    t = normalize(t-n*dot(t,n)+1e-5);
    b = cross(n,t);

    float size = uLeaf*(.5+.95*h.y*h.y+.9*step(.985,h.z))*(1.-.5*uEdge)*mix(1.,outer,vLine)*smoothstep(.3*uBare,uBare,length(cameraPosition-world));
    #ifdef ECHO
        size *= 1.35*(1.-smoothstep(.35+.8*h.x,.65+.95*h.x,uEcho));
    #endif
    vec2 k = position.xy;
    float fold = (.5+.9*h.w)*(h.z<.5 ? 1. : -1.), curl = 1.5*(h.x-.4);
    float z = fold*k.x*k.x*1.9+curl*k.y*k.y*.7;
    vec3 stretch = vel*uShutter*uPlace.w;
    world += size*(b*k.x+t*k.y+n*z)+stretch*k.y*aloft;
    vN = normalize(n-b*fold*k.x*3.8-t*curl*k.y*1.4);
    vP = world;
    float kind = floor(h.w*7.999);
    vUv = (vec2(mod(kind,4.),floor(kind/4.))+.5+k*.98)/vec2(4.,2.);
    vec4 stack = texture(uShade,.5+.5*q.xy/1.95);
    // Read the pile between the planes that enclose this leaf.
    float pile = q.z>.32 ? mix(stack.y,stack.x,clamp((q.z-.32)/.63,0.,1.))*step(q.z,1.4)
        : q.z>-.32 ? mix(stack.z,stack.y,(q.z+.32)/.64) : mix(stack.w,stack.z,clamp((q.z+.95)/.63,0.,1.));
    // Where the wave has turned the leaves aside, the fog shines into the flesh.
    float crest = .5+.5*sin(phase);
    vLight = exp(-uDense*pile*(1.-.85*min(1.,uFacing)*crest*crest*crest));
    vWet = h.y;
    vec4 e = viewMatrix*vec4(world.x,world.y*uMirror,world.z,1.);
    vDepth = -e.z;
    gl_Position = projectionMatrix*e;
    if (world.y<.004 && uMirror<0.) gl_Position = vec4(2.,2.,2.,1.);
    #endif
}
