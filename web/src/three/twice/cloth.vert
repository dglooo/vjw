// Wet cloth, threads and hair. One edge is sewn to the skin, the rest hangs where the limb was, or where it will be.
precision highp float;
uniform mat4 viewMatrix, projectionMatrix;
uniform vec3 cameraPosition;
uniform vec2 uRes;
uniform float uSide, uSpan, uSink, uSwell, uWave, uTick, uFray, uThick;
in vec3 position, aRest, aWide, aBones;
in vec4 aSeed, aCut; // aCut: where the piece begins and ends in time, how far it hangs, its place in the shot
// Centroid: a hair is thinner than a pixel, and its values must not be guessed from outside of it.
centroid out vec3 vP, vN, vW;
centroid out vec4 vCloth;
centroid out float vDepth, vShare;

// The lens pass has a limit. What is closer to the glass is spread, and thinned, here.
uniform vec3 uFocus;
float beyond(float z) { return max(0.,uFocus.y*(uFocus.x/max(z,.02)-1.)-uFocus.z)*.8; }
vec3 sway(float u, float row) {
    // The bass runs through it as one slow wave. Hats move it in small steps. No two pieces agree.
    vec2 q = vec2(u*2.1-uWave*.35+aSeed.x*37.,aSeed.y*53.);
    vec3 slow = noiseAt(q).rgb-.5, fast = noiseAt(q*vec2(3.7,1.)+vec2(floor(uTick)*.37,11.)).rgb-.5;
    float wave = sin(6.283*(1.4*u-uWave)+1.6*aSeed.z);
    return u*(.35+.65*u)*(uFray*(.95*slow+.16*fast)+uSwell*wave*vec3(.05,.24,.05)+.03*uSwell*(aSeed.xyz-.5));
}
vec3 line(float u, float x) {
    float row = uNow+uSide*uSpan*u*uNow;
    vec3 p = skin(aRest+aWide*x,aBones,row,1.)+sway(u,row);
    #ifdef THREAD
    p = thrown(p,uSide,u*uSpan,aSeed.y);
    #else
    p = thrown(p,uSide,u*uSpan,1.-3.*(1.-aSeed.y)); // a whole sheet rarely crosses the body
    #endif
    float fall = aCut.z*u*(.5+.5*u)+uSink*u*u*(.5+aSeed.w);
    p.y += uSide > 0. ? .18*fall : -fall;
    float low = .012+.02*aSeed.x;
    if (p.y < low) { // it lies down on the water and spreads
        p.xz += (aSeed.xy-.5)*min(.5,low-p.y)*1.4;
        p.y = low;
    }
    return p;
}
void main() {
    float y = position.y+.5, u = mix(aCut.x,aCut.y,y), x = position.x*2.;
    vec3 a = line(u,0.), b = line(u+.02,0.), t = b-a+vec3(0.,-1e-4,0.);
    #ifdef THREAD
    vP = a;
    vN = normalize(t);
    vW = vN;
    vec3 m = vec3(1.,uMirror,1.);
    vec4 p = projectionMatrix*viewMatrix*vec4(a*m,1.), q = projectionMatrix*viewMatrix*vec4((a+vN*.02)*m,1.);
    vec2 d = (q.xy/max(q.w,.02)-p.xy/max(p.w,.02))*uRes;
    d = vec2(-d.y,d.x)/max(length(d),1e-4);
    float px = uThick*(.5+aSeed.y)*projectionMatrix[1][1]*uRes.y/max(p.w,.05), wide = max(px,1.15)+beyond(p.w);
    vShare = min(1.,px/wide);
    p.xy += d*x*wide/uRes*p.w;
    vDepth = p.w;
    gl_Position = p;
    vCloth = vec4(x,u,aSeed.x,min(1.,beyond(p.w)/uRes.y*180.)); // how far out of focus
    #else
    vec3 w = skin(aWide,aBones,uNow+uSide*uSpan*u*uNow,0.);
    float half_ = length(w)*(1.-.55*u*aSeed.w)*(1.+uReach*u*.5), turn = u*(5.*(noiseAt(vec2(u*1.7+aSeed.x*19.-uWave*.2,aSeed.z*41.)).r-.5)+2.4*(aSeed.w-.5));
    vec3 T = normalize(t), W = normalize(w-T*dot(w,T)+1e-5), S = cross(T,W);
    // The strip is not flat: it curls across, so its folds catch the light.
    float curl = x*(.55+1.3*u)*(aSeed.z-.5)*2.;
    W = W*cos(turn)+S*sin(turn);
    S = cross(T,W);
    vP = a+half_*(W*sin(clamp(x*1.05,-1.5,1.5))+S*(.5*curl*x));
    if (vP.y < .012) vP.y = .012;
    vN = normalize(S-W*curl);
    vW = W;
    vec4 e = viewMatrix*vec4(vP*vec3(1.,uMirror,1.),1.);
    vDepth = -e.z;
    vShare = 1./(1.+.06*beyond(vDepth));
    vCloth = vec4(x,u,aSeed.x,half_);
    gl_Position = projectionMatrix*e;
    #endif
}
