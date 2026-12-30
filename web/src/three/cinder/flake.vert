// Burnt paper. On the body it lies like a scale, its root under its neighbours and its tip in the wind.
precision highp float;
uniform mat4 viewMatrix, projectionMatrix;
uniform vec3 cameraPosition, uFlight;
uniform sampler2D uA, uB, uC, uD;
uniform vec3 uFocus;
uniform vec2 uRes;
uniform float uFirst, uSize, uTick, uFlutter, uLift, uShutter;
in vec3 position;
out vec3 vP, vN;
out vec2 vCell;
out vec4 vSeed;
out float vDepth, vHold, vShade, vFire, vWhole;
void main() {
    int i = gl_InstanceID+int(uFirst), w = textureSize(uA,0).x;
    ivec2 at = ivec2(i%w,i/w);
    vec4 a = texelFetch(uA,at,0), b = texelFetch(uB,at,0), c = texelFetch(uC,at,0), d = texelFetch(uD,at,0), h = hash4(float(i)*1.37+5.), g = hash4(float(i)*.77+90.);
    vec4 m = textureLod(uRelief,c.xy,0.);
    vec3 n = unit(d.xyz);
    float hold = a.w, free = 1.-hold*hold, thick = smoothstep(.012,.11,m.a/uUnit), wild = torn(a.xyz)*hold, big = 1.-step(.5,uFirst), broad = big*smoothstep(.1,.18,m.a/uUnit); // only a chest carries whole sheets: a neck stays a neck
    float size = uSize*leaf(m.a)*mix(.95+.5*h.y,1.3+1.2*h.y*h.y,broad)*c.z*mix((.3+.75*g.y*g.y)*mix(1.,smoothstep(0.,1.4,c.w),step(d.w,.5)),1.,smoothstep(0.,.35,hold))*uStand.z*mix(1.,mix(.6,1.,smoothstep(.0,.6,n.z)),hold);
    float shy = nook(c.xy,m.r);
    size *= 1.-.45*shy*hold;
    size *= mix(1.,smoothstep(.1,.9,length(a.xyz-cameraPosition)/uStand.z),free);
    // Which way a scale points: down, and with the wind. Neighbours agree, like feathers; now and then one stands up.
    float bend = 1.5*(noiseAt(own(a.xyz).xy*2.3+11.).r-.5)+.4*(h.x-.5)+uTorn.x*(.35+1.1*wild), proud = step(.93,g.y);
    vec3 down = vec3(sin(bend),-cos(bend),0.), up = unit(down-n*dot(down,n)+.001), side = cross(up,n);
    // A scale that would hang over the outline is a short one: the chin stays a chin, and there is air between arm and side.
    size *= mix(mix(.35,1.,smoothstep(.25,.8,textureLod(uRelief,c.xy+up.xy*size/uStand.z/uPlace.xy,0.).b)),1.,free);
    float lift = mix(.4,1.,thick)*(uLift+.05+.09*h.w)+.45*proud*h.z*thick+.55*wild*h.z*h.z+uFlutter*.5*step(h.x,.06)+.16*uTick*step(g.x,.1);
    mat3 rest = mat3(side,up*cos(lift)+n*sin(lift),n*cos(lift)-up*sin(lift));
    // In the air it lies flat along its way, like a leaf in a river, and rolls.
    vec3 way = unit(b.xyz+vec3(.02,.01,.03)+mix(.5,2.4,step(3.5,d.w))*length(b.xyz)*(g.xyz-.5)), flat_ = unit(vec3(.9*(h.x-.5),1.,.9*(h.z-.5)+.35)), over = unit(cross(way,flat_));
    float t = b.w, turn = (1.1+1.6*g.x*g.x)*sin(t*(1.5+2.6*h.y)+6.28*h.z)+step(.82,g.w)*t*3.;
    mat3 fly = spin(way,turn)*mat3(over,way,cross(over,way));
    float loose = smoothstep(0.,.5,free)*min(1.,t*4.+step(.001,hold))*mix(1.,.3,step(.5,d.w)*step(d.w,1.5)); // a sheet that will come back keeps its face to the light
    vec3 U = unit(mix(rest[1],fly[1],loose)), N = mix(rest[2],fly[2],loose);
    N = unit(N-U*dot(U,N));
    vec3 S = cross(U,N);
    vec2 k = position.xy;
    float y = k.y+.5, curl = .06+.4*g.w*g.w*mix(.4,1.,thick)+.5*proud+free*(1.5*g.x-.6), fold = -.55-.7*h.x+.35*sin(y*6.+h.y*20.), wave = .06*sin(y*6.+9.*h.w+k.x*5.);
    vec3 X = S*k.x*(1.35+.5*g.z)*(1.-.4*free)+U*(y-.2)*(1.+.45*free*h.w)+N*(curl*y*y*.5+fold*k.x*k.x+wave*y);
    vec3 bent = unit(N-U*(curl*y+6.*.06*cos(y*6.+9.*h.w+k.x*5.))-S*2.*fold*k.x);
    vP = a.xyz+X*size+(b.xyz*uShutter*free-uFlight*step(.5,free))*(y-.5);
    vN = bent;
    vCell = k;
    vSeed = vec4(h.x,g.y,h.w,g.z);
    vWhole = big;
    vHold = hold;
    vFire = fire(a.xyz)*(1.-.75*calm(a.xyz))*step(1.,hold)*smoothstep(.75,.15,n.y)*smoothstep(.1,.03,length(a.xyz-point(c.xy,m.r))/uStand.z); // the fire is in the body, not in the air
    vec4 e = viewMatrix*vec4(vP,1.);
    vDepth = -e.z;
    // One light for the whole body comes first, then the tilt of every single sheet.
    float form = mix(.42,1.12,smoothstep(-.15,.85,dot(n,uLamp)))*(1.-.72*shy);
    vShade = mix(mix(.4,.85,smoothstep(.3,1.,vDepth/uFocus.x)),m.g*form,hold); // what flies close to the lens is dark
    // Too thin for a sample, or a round blot out of focus: not here.
    float z = max(.05,vDepth), dots = size*projectionMatrix[1][1]*uRes.y/z, blur = min(uFocus.z,uFocus.y*abs(1.-uFocus.x/z));
    bool gone = a.y < .0 || size < .001 || dots < 1.6*(1.+2.*h.w) || free > .5 && dots < 1.6*blur;
    gl_Position = gone ? vec4(2.,2.,2.,1.) : projectionMatrix*e;
}
