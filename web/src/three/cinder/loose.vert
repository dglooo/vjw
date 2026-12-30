// Flakes close to the glass: a box of them goes with the lens, and the wind runs through it.
precision highp float;
uniform mat4 viewMatrix, projectionMatrix;
uniform vec3 uWind, uFlight, uRun, uFocus;
uniform vec4 uBox;
uniform vec2 uRes;
uniform float uSize, uNear, uShutter;
in vec3 position;
in vec2 aSeat;
out vec3 vP, vN;
out vec2 vCell;
out vec4 vSeed;
out float vDepth, vHold, vShade, vFire, vWhole;
void main() {
    vec4 h = hash4(aSeat.y*2.3+7.), g = hash4(aSeat.y*1.3+70.);
    vec3 p = (h.xyz*2.-1.)*uBox.w+uRun*(.6+.8*h.w)+.5*(noiseAt(vec2(aSeat.y*.37,.15*uAge)).rgb-.5)*uBox.w;
    p = uBox.xyz+mod(p-uBox.xyz+uBox.w,2.*uBox.w)-uBox.w;
    vec3 way = unit(uWind+length(uWind)*1.2*(g.xyz-.5)), flat_ = unit(vec3(.9*(h.x-.5),1.,.9*(h.z-.5)+.35)), over = unit(cross(way,flat_));
    mat3 fly = spin(way,(1.1+1.6*g.x)*sin(uAge*(.8+1.4*h.y)+6.28*h.z)+6.28*g.w)*mat3(over,way,cross(over,way));
    vec4 mid = projectionMatrix*viewMatrix*vec4(p,1.), face = projectionMatrix*viewMatrix*vec4(uHead.xyz,1.);
    // One that is a dark blot shrinks before it can cover the face.
    float z = max(.05,mid.w), blur = min(uFocus.z,uFocus.y*abs(1.-uFocus.x/z)), off = length((mid.xy/z-face.xy/max(.05,face.w))*vec2(uRes.x/uRes.y,1.));
    float y = position.y+.5, x = position.x, curl = .3+1.2*g.x, fold = -.6-.7*h.x+.35*sin(y*6.+h.y*20.), size = uSize*(.45+1.3*g.y*g.y)*mix(1.,smoothstep(.45,.95,off),smoothstep(3.,9.,blur)), dots = size*projectionMatrix[1][1]*uRes.y/z;
    vP = p+fly*vec3(x*(.75+.3*g.z),y-.5,curl*y*y*.5+fold*x*x)*size+(uWind/uStand.z*(.6+.8*h.w)*uShutter-uFlight)*(y-.5);
    vN = unit(fly*vec3(-2.*fold*x,-curl*y,1.));
    vCell = position.xy;
    vSeed = vec4(h.x,g.y,h.w,g.z);
    vHold = vFire = 0.;
    vWhole = 1.;
    vShade = .45;
    vec4 e = viewMatrix*vec4(vP,1.);
    vDepth = -e.z;
    // A few of them, and none that has become a round blot.
    bool gone = fract(aSeat.y*.618) > uNear || z < .16 || p.y < .02 || dots < 2.6*blur || dots < 4.;
    gl_Position = gone ? vec4(2.,2.,2.,1.) : projectionMatrix*e;
}
