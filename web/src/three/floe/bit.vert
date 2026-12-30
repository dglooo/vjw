// ПОДО ЛЬДОМ · what flies: drops of water as short streaks, splinters of ice as small crystals. Thrown out along the line of a blow, they rise, hang and fall.
precision highp int;
uniform vec4 uSpit[6], uSpitTo[6]; // from: x, z, age, force · to: x, z, how long the tip takes, how high it starts
uniform vec2 uFocus;
in vec3 position;
flat out vec4 vTint;
flat out vec3 vSpan;
out vec3 vAt;
out vec2 vLocal;
out vec3 vRound; // of a splinter: its normal if it were a pebble
uvec4 pcg(uvec4 v) {
    v = v*1664525u+1013904223u;
    v += v.yzxy*v.wxyz; v ^= v>>16u; v += v.yzxy*v.wxyz;
    return v;
}
vec4 dice(uint a, uint b) { return vec4(pcg(uvec4(a,b,a^b,a+7u*b))>>8)/16777216.; }
vec3 turn(vec4 q, vec3 v) { return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
void main() {
    uint id = uint(gl_InstanceID);
    int e = int(id%6u);
    vec4 r = dice(id,13u), q = dice(id,29u), a = uSpit[e], b = uSpitTo[e];
    float t = a.z-r.x*b.z, big = pow(q.x,6.);
    vec2 way = normalize(b.xy-a.xy+1e-4), side = vec2(-way.y,way.x);
    // Most of it leaves in dense clots, the rest as a thin fan.
    float clot = floor(r.x*7.), lift = (.35+.65*fract(clot*.618))*(.25+.75*q.y);
#ifdef SPLINTER
    vec3 v = vec3(side.x,0.,side.y)*(r.y-.5)*3.4+vec3(way.x,0.,way.y)*(r.z-.5)*2.+vec3(0.,1.6+6.4*lift,5.*q.z*q.z-.6);
    float drag = .35, size = (.03+.12*q.w*q.w)*clamp(length(vec3(a.x,0.,a.y)-uEyeAt)/11.,.16,1.);
#else
    vec3 v = vec3(side.x,0.,side.y)*(r.y-.5)*(1.+2.8*q.z)+vec3(way.x,0.,way.y)*(r.z-.5)*1.4+vec3(0.,1.5+11.*lift*sqrt(q.z),.5*(q.w-.4));
    float drag = 1.3, size = .0011+.0042*big;
#endif
    v *= a.w;
    float s = max(t-.009,0.);
    vec3 from = vec3(mix(a.x,b.x,r.x)+side.x*(r.w-.5)*.35,b.w*r.w,mix(a.y,b.y,r.x)+side.y*(r.w-.5)*.35);
    vec3 p = from+v*(1.-exp(-drag*t))/drag-vec3(0.,3.2*t*t,0.), o = from+v*(1.-exp(-drag*s))/drag-vec3(0.,3.2*s*s,0.);
    bool out_ = t <= 0. || p.y < 0. || a.w <= 0.;
#ifdef SPLINTER
    float spin = (q.z-.5)*(5.+9.*r.w)*t+6.283*r.y;
    vec3 axis = normalize(r.yzw-.5+1e-3);
    vLocal = vec2(0.);
    vSpan = vec3(0.);
    vec3 form = vec3(1.,.55+.4*r.z,.4+.35*r.y);
    vec4 way_ = vec4(axis*sin(.5*spin),cos(.5*spin));
    vAt = p+turn(way_,position*(.75+.5*fract(position.zxy*7.13+r.xyz*9.))*form)*size;
    vRound = turn(way_,position/form);
    vTint = vec4(climb(p),q.w,r.xy);
    gl_Position = out_ ? vec4(2.,2.,2.,1.) : onto(seen(vAt));
#else
    vec3 S = seen(p), O = seen(o);
    vRound = vec3(0.);
    size *= clamp(S.z/3.,.22,3.2);
    float px = uRes.y*.5/(uTan.y*max(S.z,.03)), coc = min(uFocus.y*abs(S.z-uFocus.x)/max(S.z,.03),9.), w = max(size*px,.5);
    vec2 pa = S.xy/(uTan*S.z)*uRes*.5, pb = O.xy/(uTan*max(O.z,.03))*uRes*.5, d = pa-pb;
    float span = min(length(d),.06*uRes.y), e_ = w+coc+1.2;
    vec2 dir = span > .01 ? normalize(d) : vec2(1.,0.);
    vSpan = vec3(span,w+coc,.7+.3*coc);
    vLocal = e_*position.xy+vec2(span*(.5+.5*position.x),0.);
    vTint = vec4((RED*(.12+1.5*climb(p))+COLD*(.3+1.*r.w*r.w))*min(1.,size*px/.5)*clamp(w*(span+2.*w)/((w+coc)*(span+2.*(w+coc))),0.,1.),0.);
    vAt = p;
    vec4 c = onto(S);
    gl_Position = out_ || S.z < .05 ? vec4(2.,2.,2.,1.) : vec4((2.*(pb+mat2(dir,vec2(-dir.y,dir.x))*vLocal)/uRes)*c.w,c.zw);
#endif
}
