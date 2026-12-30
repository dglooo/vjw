// A drop of resin on its thread. Gravity is −z here, because the trunk stands. Its body is a ball lens.
uniform vec4 uResin; // where, and its radius; 0 = there is none
uniform float uNeck;
float bead(vec3 p) {
    vec3 q = p-uResin.xyz;
    float a = uResin.w, b = .16*a, h = uNeck*a, k = (a-b)/h, c = sqrt(1.-k*k); // two unequal balls and the skin between them
    vec2 e = vec2(length(q.xy),q.z);
    float m = dot(e,vec2(-k,c));
    return m<0. ? length(e)-a : m>c*h ? length(e-vec2(0.,h))-b : dot(e,vec2(c,k))-a;
}
float fire(float s) { return .1+1.3*smoothstep(0.,16.,s); }
/** The hollow of the tree along `d`, seen from a point inside it. `d.z` looks down the hollow. */
float within(vec3 d, float s0) {
    vec3 o = vec3(axis(s0).x,-SILL-s0,axis(s0).y), r = vec3(d.x,-d.z,d.y);
    float t = .1, haze = 0., s = 1.;
    for (int i=0; i<34; i++) {
        s = hollow(o+r*t);
        if (s<.006*t || t>16.) break;
        s = max(s,.01)*.8;
        haze += s*.05*(.1+.8*smoothstep(1.,15.,t));
        t += s;
    }
    vec3 p = o+r*t;
    float deep = -p.y-SILL-s0, edge = exp(-max(0.,inside)/.2);
    return haze+(t<16. ? fire(deep)*(.07+.6*edge) : 0.);
}
/** Red and cold light of the drop where `rd` meets it at `p`. */
vec2 resin(vec3 p, vec3 rd, mat3 look) {
    const vec2 e = vec2(1.,-1.)*.0015;
    vec3 n = normalize(e.xyy*bead(p+e.xyy)+e.yyx*bead(p+e.yyx)+e.yxy*bead(p+e.yxy)+e.xxx*bead(p+e.xxx));
    float nv = max(0.,-dot(n,rd)), a = uResin.w;
    vec3 into = refract(rd,n,1./1.45);
    vec3 far = p+into*2.*a*max(.05,-dot(into,n)), m = normalize(far-uResin.xyz);
    vec3 out_ = refract(into,-m,1.45);
    if (dot(out_,out_)<.5) out_ = reflect(into,-m);
    float mirror = .04+.96*pow(1.-nv,5.);
    float world = within(normalize(out_*look),11.)*smoothstep(0.,.35,nv);
    vec3 back = reflect(rd,n);
    float glint = pow(max(0.,dot(back,uRim.xyz)),700.)*9.+pow(max(0.,dot(back,uRim.xyz)),26.)*.16;
    float across = pow(max(0.,-dot(m,uRim.xyz)),18.)*.5; // the lens gathers the cold light on its far side
    float body = smoothstep(1.5,1.,length(p-uResin.xyz)/a); // the thread is too thin for a world of its own
    return vec2(uGlow*world*(1.-mirror)*mix(.15,1.,body),uRim.w*(mix(.12,1.,body)*(glint+across*nv)+mirror*.1*(.3+max(0.,back.y))));
}
