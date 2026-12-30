// РАЗРЯД · molten metal. It is thrown out white, falls, and cools through orange to black.
precision highp float;
precision highp int;
uniform vec2 uRes;
uniform vec3 uHitA, uHitB;
uniform float uSpill, uSpray, uBoil; // time of the matter since the blow, how much comes off, does it go on
in vec3 position;
out vec2 vLocal;
flat out vec4 vTint;
flat out vec3 vBody;
uvec4 pcg(uvec4 v) {
    v = v*1664525u+1013904223u;
    v += v.yzxy*v.wxyz; v ^= v>>16u; v += v.yzxy*v.wxyz;
    return v;
}
vec4 dice(uint a, uint b) { return vec4(pcg(uvec4(a,b,a^b,a+7u*b))>>8)/16777216.; }
void main() {
    uint id = uint(gl_InstanceID);
    vec4 r = dice(id,41u), q = dice(id,57u);
    vec3 from, v;
    float born = 0., angle = 6.28319*q.x;
    if (r.x < .86) {
        // The metal boils where the channel stands on it.
        bool left = r.x < .68;
        vec4 S = left ? uA : uB;
        from = left ? uHitA : uHitB;
        vec3 n = normalize(from-S.xyz), e = normalize(cross(n,vec3(.1,1.,.3))), f = cross(n,e);
        float open_ = 1.5*sqrt(q.y);
        v = (n*cos(open_)+(e*cos(angle)+f*sin(angle))*sin(open_))*(.3+4.6*q.z*q.z*q.z);
        born = r.y < .3 ? .03*r.z : 3.4*(r.y-.3);
    } else {
        int i = int(r.y*7.99);
        vec3 a = uLamp[2*i].xyz, d = uLamp[2*i+1].xyz-a, n = normalize(d+1e-4), e = normalize(cross(n,vec3(.1,1.,.3)));
        from = a+d*q.y;
        v = (e*cos(angle)+cross(n,e)*sin(angle)+n*(q.w-.5))*(.25+2.2*q.z*q.z);
        born = .5*r.z*r.z;
    }
    // After the blow the metal goes on boiling and drips.
    float round_ = 1.6+1.2*q.w, again = floor(max(0.,uSpill-born)/round_);
    float age = uSpill-born-round_*again, life = .5+1.7*r.w, show = step(0.,age)*smoothstep(life,life*.6,age)*step(r.z,uSpray*(again > 0. ? .3*uBoil : 1.));
    vec3 fall = vec3(.1*(r.w-.5),-.12-.4*q.y,0.);
    float t = max(age,0.), s = max(t-.045,0.);
    vec3 p = from+v*(1.-exp(-2.3*t))/2.3+fall*t*t, o = from+v*(1.-exp(-2.3*s))/2.3+fall*s*s;
    float heat = 1.3*exp(-t*(.55+1.5*r.z));
    vec3 a = seen(p), b = seen(o);
    float px = uRes.y*.5/(uTan.y*max(a.z,.03)), coc = blur(a.z), big = pow(q.w,12.), w = max((.0004+.0026*big)*px,.42);
    vec2 pa = onto(a)*uRes*.5, pb = onto(b)*uRes*.5, d = pa-pb;
    float span = min(length(d),uRes.y*.25);
    vec2 dir = span > .001 ? normalize(d) : vec2(1.,0.);
    show *= open(p,uA)*open(p,uB)*smoothstep(.06,.55,min(a.z,b.z))*clamp(w*(span+2.*w)/((w+coc)*(span+2.*(w+coc))),0.,1.);
    vTint = vec4(mix(vec3(dot(ember(heat),vec3(.4))),ember(heat),.72)*(.7+2.*q.x*q.x)*show,0.);
    vBody = vec3(span,w+coc,.7+.3*coc);
    float e = w+coc+vBody.z+1.;
    vLocal = e*position.xy+vec2(span*(.5+.5*position.x),0.);
    gl_Position = show < .004 || min(a.z,b.z) < .04 ? vec4(2.,2.,2.,1.) : vec4(2.*(pb+mat2(dir,vec2(-dir.y,dir.x))*vLocal)/uRes,0.,1.);
}
