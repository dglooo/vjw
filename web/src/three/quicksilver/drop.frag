precision highp float;
precision highp int;
uniform vec2 uRes;
uniform float uMirror;
flat in vec4 vAt, vTurn;
flat in vec2 vKind;
layout(location=0) out vec4 outColor;
vec3 turn(vec3 p, vec4 q) { return p+2.*cross(q.xyz,cross(q.xyz,p)+q.w*p); }
/** A bead or a small cube on the way of a ray: the way to it and its slope, or -1. */
float strike(vec3 o, vec3 d, out vec3 n, out float edge) {
    vec3 c = o-vAt.xyz;
    n = -d;
    edge = 0.;
    if (vKind.x < .5) {
        // Drawn out along its own axis while it flies.
        vec3 k = vec3(1.,1./(1.+vKind.y),1.)/vAt.w, a = turn(c,vec4(-vTurn.xyz,vTurn.w))*k, b = turn(d,vec4(-vTurn.xyz,vTurn.w))*k;
        float q = dot(b,b), m = dot(a,b), h = m*m-q*(dot(a,a)-1.);
        if (h < 0.) return -1.;
        float t = (-m-sqrt(h))/q;
        n = normalize(turn((a+b*t)*k,vTurn));
        return t;
    }
    vec3 a = turn(c,vec4(-vTurn.xyz,vTurn.w))/vAt.w, b = turn(d,vec4(-vTurn.xyz,vTurn.w))/vAt.w, k = 1./(b+vec3(equal(b,vec3(0.)))*1e-6), x = -a*k-abs(k)*.86, y = -a*k+abs(k)*.86;
    float t = max(x.x,max(x.y,x.z));
    if (t > min(y.x,min(y.y,y.z))) return -1.;
    vec3 p = (a+b*t)/.86, e = smoothstep(vec3(.84),vec3(1.),abs(p)), f = vec3(equal(x,vec3(t)));
    edge = max((1.-f.x)*e.x,max((1.-f.y)*e.y,(1.-f.z)*e.z));
    e = max(e,f);
    n = normalize(turn(normalize(e*sign(p)),vTurn));
    return t;
}
void main() {
    vec3 d = sight(gl_FragCoord.xy/uRes), n, o = uEyeAt;
    float pay = 1., z = 0.;
    if (uMirror > .5) {
        // The same drop in the broken water: seen from the point where the ray meets it.
        if (d.y > -1e-4) discard;
        float t = o.y/-d.y;
        o += d*t;
        vec3 m = water(o.xz,t);
        pay = fresnel(dot(-d,m));
        z = t*dot(d,uLook[2])-.002*t;
        d = reflect(d,m);
        d.y = abs(d.y);
    }
    float edge, t = strike(o,d,n,edge);
    if (t < 0.) discard;
    vec3 p = o+d*t, r = reflect(d,n);
    vec3 col = metal(MERCURY,d,n)*back(p+n*.01,r,clamp(2.*t*uTan.y/uRes.y/vAt.w,.004,.4))+vec3(.62,.7,.8)*edge*edge;
    if (uMirror < .5) z = t*dot(d,uLook[2]);
    outColor = uMirror > .5 ? vec4(col*pay,0.) : vec4(min(col,vec3(24.)),z);
    gl_FragDepth = clamp(z/64.,0.,1.);
}
