// Water that is thrown out of the cloth, and the water that the boots tear up. Grain in the light, nothing more.
precision highp float;
uniform mat4 viewMatrix, projectionMatrix;
uniform vec2 uRes;
uniform float uFeet[4];
uniform float uAway; // drops that still sit on one spot of the skin would add up to a lamp
uniform float uSide, uSpan, uSink, uTick, uWave, uKicks[4], uForce, uCount;
in vec3 position, aRest, aBones;
in vec4 aSeed;
centroid out vec2 vUv;
centroid out float vDepth, vLight;

uniform vec3 uFocus;
float beyond(float z) { return max(0.,uFocus.y*(uFocus.x/max(z,.02)-1.)-uFocus.z)*.4; }
// Where a drop is, `back` seconds ago.
vec3 fly(float back) {
    #ifdef SPLASH
    int k = gl_InstanceID%4, j = (gl_InstanceID/4)%2;
    float age = uKicks[k]-back, a = 6.283*aSeed.x, up = (.5+2.9*aSeed.y*aSeed.y*aSeed.y)*uForce, out_ = (.1+1.5*aSeed.z*aSeed.z)*uForce;
    return vec3(uFeet[2*j]+cos(a)*(.08+out_*age),up*age-4.9*age*age,uFeet[2*j+1]+sin(a)*(.14+out_*age));
    #else
    float u = pow(aSeed.x,.75)+back*(.5+aSeed.z), jump = floor(uTick)*.13;
    vec3 p = thrown(skin(aRest,aBones,uNow+uSide*uSpan*u*uNow,1.),uSide,u*uSpan,aSeed.y);
    vec3 off = vec3(fract(aSeed.y*7.7+jump*.21),aSeed.z,fract(aSeed.w*3.3+jump*.17))-.5;
    p += off*(.03+.62*u*u)*(1.+uReach*u);
    p.y += uSide > 0. ? .1*u*u : -u*u*(.5*aSeed.w+1.5*uSink)-back*2.*uSink;
    return p;
    #endif
}
void main() {
    vec3 m = vec3(1.,uMirror,1.), p = fly(0.), o = fly(.03);
    #ifdef SPLASH
    float age = uKicks[gl_InstanceID%4], size = .0006+.0021*aSeed.w*aSeed.w*aSeed.w;
    vLight = .8*step(0.,p.y)*smoothstep(1.2,.1,age)*step(age,8.);
    #else
    float size = .0006+.0016*pow(aSeed.y,7.);
    vLight = uAway*uAway*(1.-aSeed.x*.6)*step(.004,p.y)*(.2+aSeed.z);
    #endif
    // A drop is a short stroke: the shutter stays open while it falls.
    vec4 c = projectionMatrix*viewMatrix*vec4(p*m,1.), q = projectionMatrix*viewMatrix*vec4(o*m,1.);
    vDepth = c.w;
    vec2 d = (q.xy/max(q.w,.02)-c.xy/max(c.w,.02))*uRes*.5;
    float run = min(length(d),90.), px = size*projectionMatrix[1][1]*uRes.y*.5/max(c.w,.05), wide = max(px,.75)+beyond(c.w);
    d = run > .5 ? d/length(d) : vec2(0.,1.);
    vLight *= mix(1.,.25,smoothstep(4.,20.,abs(uFocus.y*(uFocus.x/max(c.w,.02)-1.)))); // few discs, they are not the subject
    vLight *= min(1.,px*px/(wide*wide))*(wide+2.)/(wide+2.+.35*run);
    vec2 s = position.xy*2.;
    c.xy += (d*(s.y*(wide+.5*run)+.5*run)+vec2(-d.y,d.x)*s.x*wide)*2./uRes*c.w;
    vUv = s;
    gl_Position = c;
}
