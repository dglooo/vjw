// ПОДО ЛЬДОМ · what the lying sheet and the standing slabs are made of, and the red light that climbs into both.
uniform vec3 uEyeAt;
uniform mat3 uLook; // right, up, ahead
uniform vec2 uTan, uRes;
uniform sampler2D uIce, uChip, uNear, uFar; // grain and planes of the ice, maps of its cracks
uniform vec4 uNearAt, uFarAt; // the two maps of the cracks: middle, half size, reach
uniform vec4 uFire[2]; // red light below: x, z, reach, power
uniform vec4 uBody; // what passes under the ice: x, z, heading, half its length
uniform vec4 uFrost; // the front of the frost: middle, how far it has come, how much of it
uniform vec2 uPlace; // every shot lies elsewhere on the lake
uniform float uEmber, uDrift;
const vec3 RED = vec3(1.,.036,.042), COLD = vec3(.8,.85,.92), MOON = vec3(.42,.72,-.55);

/** Strong red light bleeds into orange and pink, as it does on film. */
vec3 burn(vec3 c) { return c+c.r*c.r*vec3(0.,.022,.017)/(1.+.4*c.r); }
vec3 seen(vec3 p) { return (p-uEyeAt)*uLook; }
vec4 onto(vec3 s) { return vec4(s.xy/uTan,1.0002*s.z-.04,s.z); }
float fires(vec2 p) {
    float sum = uEmber;
    for (int i = 0; i < 2; i++) {
        vec2 d = (p-uFire[i].xy)/uFire[i].z;
        sum += uFire[i].w/pow(1.+dot(d,d),1.5);
    }
    return sum;
}
/** Something very large. It is never seen, it only hides the light. */
float body(vec2 p) {
    float c = cos(uBody.z), s = sin(uBody.z);
    vec2 d = p-uBody.xy+(texture(uIce,p*.03+.3).ra-.5)*.7*uBody.w;
    d = vec2(c*d.x+s*d.y,(c*d.y-s*d.x)*2.6);
    return smoothstep(1.2,.6,length(d)/uBody.w);
}
/** Red light on the underside of the sheet. Old fractures catch it on one side, it runs away from its source in streaks. */
float under(vec2 at) {
    vec2 q = at-uFire[0].xy, p = at+uPlace, w = texture(uIce,p*.05+uDrift).rg-.5;
    vec4 a = texture(uChip,p*.045+w*.1), b = texture(uChip,p*vec2(.17,.11)-w*.2+.3);
    float cloud = smoothstep(.36,.72,texture(uIce,p*.07+w*.25+uDrift*.6).r), ray = texture(uIce,vec2(atan(q.y,q.x)*1.1141,length(q)*.05+.3)).g*(.4+1.2*texture(uIce,p*vec2(.52,.21)+w*.3).g);
    float fine = pow(b.b,4.)*smoothstep(.35,.8,b.a), plane = pow(a.r,3.)*smoothstep(.2,.6,a.g)*(.06+1.9*fine)+pow(b.r,4.)*smoothstep(.35,.7,b.g)*(.25+1.9*fine);
    vec4 thread = texture(uIce,p*.61+w);
    plane = plane*(.25+1.7*thread.g*thread.g+.5*thread.a)+.5*smoothstep(.05,.0,thread.b)*thread.g*thread.g;
    return fires(at)*(.012+(.25+.85*cloud)*(plane*(.45+3.4*ray)+.08*ray*ray))*(1.-.94*body(at));
}
/** How much of it reaches a place in the open air or in a slab. */
float climb(vec3 p) {
    float h = max(p.y,0.);
    return fires(p.xz)*(1.1*exp(-1.9*h)+.34*exp(-.42*h));
}
vec3 haze(vec3 d) {
    float up = max(d.y,0.), side = atan(d.x,-d.z), a = texture(uIce,vec2(side*.23,up*.42)+uDrift*.12).r, b = texture(uIce,vec2(side*.51,up*.9)-uDrift*.2).r;
    float cloud = smoothstep(.36,.86,.62*a+.38*b), east = .16+.84*smoothstep(-.1,.75,side)*smoothstep(1.7,.9,side);
    return vec3(.0028,.0034,.0048)+vec3(1.,.06,.065)*(.4*uEmber+.24*min(uFire[0].w,1.6))*(.55*exp(-8.*up)+(.1+16.*cloud*cloud*east)*exp(-1.8*up));
}
/** The nearest crack to a place on the sheet: distance to its edge, force, depth of its wall, half its gap. */
vec4 chart(vec2 p) {
    vec2 a = (p-uNearAt.xy)/uNearAt.z;
    vec4 k = max(abs(a.x),abs(a.y)) < .985 ? textureLod(uNear,.5+.5*a,0.) : textureLod(uFar,.5+.5*(p-uFarAt.xy)/uFarAt.z,0.);
    if (uFrost.w > 0. && length(p-uFrost.xy) < uFrost.z) k.x += 9.; // frozen over
    return k;
}
vec2 jagged(vec2 p) { return (texture(uIce,p*.9).ra-.5)*.05+(texture(uIce,p*4.3).ra-.5)*.014; }
