// The storm off the torn side: an endless stream of sheets. It has flakes of its own, so the body stays whole while it blows.
precision highp float;
uniform mat4 viewMatrix, projectionMatrix;
uniform vec3 uWind, uFlight, uFocus;
uniform vec2 uRes;
uniform float uSize, uStream, uRush, uRoot, uShutter;
in vec3 position;
in vec2 aSeat;
out vec3 vP, vN;
out vec2 vCell;
out vec4 vSeed;
out float vDepth, vHold, vShade, vFire, vWhole;
// Where a sheet is after a part of its way, in the measure of the body: neighbours run together in long folds, and fan out.
vec3 path(float life, vec4 h, vec4 g) {
    float crown = (uHead.y-uRoot)/uStand.z, far = life*(1.7+1.9*g.x), y = mix(-.6,crown+.1,h.z), edge = mix(.12+.2*g.w,.07+.03*g.w,smoothstep(crown-.22,crown-.12,y));
    vec4 fold = noiseAt(vec2(.9*far-.6*uRush,2.3*y)+11.), coil = noiseAt(vec2(2.6*far-1.1*uRush,5.1*y+.3*uAge)+3.*fold.rg);
    // It leaves the outline and runs behind the body: nothing of it covers the person.
    return vec3(uTorn.x*edge,y,-.03-.1*g.y)+unit(vec3(uTorn.x,.1,0.))*far
        +vec3(.16*(coil.b-.5),.85*(fold.r-.5)+.3*(coil.r-.5)+.3*y,.2-1.1*g.y+.4*(fold.b-.5))*min(1.,1.1*far);
}
void main() {
    vec4 h = hash4(aSeat.y*1.9+17.), g = hash4(aSeat.y*.83+170.);
    float life = fract(h.x+uRush*(.6+.8*h.y)), there = smoothstep(0.,.1,uStream-fract(aSeat.y*.618));
    vec3 o = vec3(uStand.x,uRoot,uStand.y), at = path(life,h,g), next = path(life+.012,h,g), way = unit(next-at+.004*(hash4(aSeat.y*2.7+330.).xyz-.5));
    vec3 p = o+uStand.z*at, flat_ = unit(vec3(.7*(h.x-.5),1.,.9*(h.w-.5)+.45)), over = unit(cross(way,flat_));
    mat3 fly = spin(way,1.1*sin(5.*life*(1.+g.z)+6.28*h.w)+1.1*(g.w-.5))*mat3(over,way,cross(over,way));
    // Whole sheets peel off, and the way grinds them down.
    float size = uSize*uStand.z*there*(.3+1.5*g.y*g.y*g.y+.35*h.w)*smoothstep(0.,.05,life)*smoothstep(1.,.6,life)*(1.1-.5*life);
    float y = position.y+.5, x = position.x, curl = .3+1.2*g.x, fold = -.6-.7*h.x+.35*sin(y*6.+h.y*20.);
    vP = p+fly*vec3(x*(.8+.35*g.z),1.25*(y-.5),curl*y*y*.5+fold*x*x)*size+(uWind*uShutter-uFlight)*(y-.5);
    vN = unit(fly*vec3(-2.*fold*x,-curl*y,1.));
    vCell = position.xy;
    vSeed = vec4(h.x,g.y,h.w,g.z);
    vHold = vFire = 0.;
    vWhole = 1.;
    vec4 e = viewMatrix*vec4(vP,1.);
    vDepth = -e.z;
    vShade = mix(.95,.5,smoothstep(0.,.8,life))*mix(.5,1.,smoothstep(.35,.9,vDepth/uFocus.x));
    float z = max(.05,-(viewMatrix*vec4(p,1.)).z), dots = size*projectionMatrix[1][1]*uRes.y/z, blur = min(uFocus.z,uFocus.y*abs(1.-uFocus.x/z));
    gl_Position = z < .3 || p.y < .02 || dots < 3. || dots < 1.8*blur ? vec4(2.,2.,2.,1.) : projectionMatrix*e;
}
