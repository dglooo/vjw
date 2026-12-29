// Leaves in front of the glass. Their depth is their rank, so they are drawn far to near without a sort.
precision highp float;
uniform mat4 projectionMatrix, viewMatrix;
uniform vec3 uFocus;
uniform vec2 uRes;
uniform vec4 uHero; // where the held leaf hangs, w its presence
uniform float uFlow, uTravel, uCount, uNear, uSpeed, uTick, uFlutter, uSeedling;
in vec3 position;
out vec2 vUv;
out vec3 vN, vV;
out vec2 vCell;
out float vBlur, vShow;

void main() {
    vec2 span = vec2(1.)/vec2(projectionMatrix[0][0],projectionMatrix[1][1]), k = position.xy;
    #ifdef HERO
        float z = uHero.z, size = .16, spin = .42+.13*sin(uFlow*1.9)+.04*sin(uFlow*7.)+.1*uFlutter;
        vec3 c = vec3(uHero.xy*span*z,-z), t = normalize(vec3(.3+.05*sin(uFlow*1.3),1.,.12));
        vec2 pace = vec2(0.);
        float fold = .42, curl = .95, bump = .02*sin(k.y*17.+abs(k.x)*13.)*abs(k.x), kind = 0.;
        vShow = uHero.w;
    #else
        float id = float(gl_InstanceID), rank = 1.-id/uCount;
        vec4 h = hash4(id+17.+61.*uSeedling), g = hash4(id*3.+5.);
        float z = mix(.3,4.6,rank*rank)*.5/span.y;
        vec2 pace = vec2(.34*(h.z-.3),-.16-.2*g.x);
        vec2 at = fract(h.xy+pace*uFlow/(.5+z)+vec2(-uTravel*1.3/(.35+z),0.))*2.-1.;
        vec3 c = vec3(at*(span*z+.09),-z), t = normalize(vec3(g.x-.5,1.,.2*(g.y-.5)));
        float size = .045+.05*g.y*g.y, spin = uFlow*(1.1+1.9*g.z)+6.28*g.w+.6*floor(uTick*step(g.x,.3)+h.w*5.);
        float fold = .4+.9*h.w, curl = 1.5*(g.w-.4), bump = 0., kind = floor(g.x*7.999);
        vShow = step(h.z,uNear);
    #endif
    vec3 n = normalize(vec3(sin(spin),.45*cos(spin*.7+c.x*6.),cos(spin)));
    t = normalize(t-n*dot(t,n));
    vec3 b = cross(n,t);
    float blur = abs(uFocus.y*(1.-uFocus.x/z)), px = uRes.y*.5*projectionMatrix[1][1]/z;
    vBlur = min(blur,uFocus.z*7.)/(size*px);
    float grow = 1.+2.2*vBlur;
    vec3 p = c+size*grow*(b*k.x+t*k.y)+size*n*(fold*k.x*k.x*1.7+curl*k.y*k.y*.6+bump);
    p += vec3(pace.x,pace.y,0.)*uSpeed*k.y*z*.5;
    vN = normalize(n-b*fold*k.x*3.4-t*curl*k.y*1.2);
    vV = normalize(-p);
    vUv = vec2(mod(kind,4.),floor(kind/4.));
    vCell = k*grow;
    gl_Position = vShow>0. ? projectionMatrix*vec4(p,1.) : vec4(2.,2.,2.,1.);
}
