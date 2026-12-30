// The dark studio the metal lives from: a soft cobalt window, thin white strips, a grey card, true darkness. And the water under it.
uniform vec3 uEyeAt;
uniform mat3 uLook;
uniform vec2 uTan, uBack; // half the picture · the way back to the lens on the floor
uniform float uSide, uRear; // the light can also stand behind the metal
uniform vec4 uBand, uLamp; // window: height, slope, half width, light · strips, card, strip height, one more light
uniform vec4 uRipple[8]; // rings: x, z, age, force
uniform float uCalm, uSwim;
uniform sampler2D uNoise;
const vec3 MERCURY = vec3(.69,.76,.84);

/** `soft` is the angle that one pixel of the metal gathers. */
vec3 studio(vec3 d, float soft) {
    vec2 a = d.xz/max(length(d.xz),1e-4);
    float c = dot(a,uBack), s = uSide*(a.y*uBack.x-a.x*uBack.y), up = max(d.y,0.);
    // The window stands on both sides of the lens and leans.
    float e = d.y-uBand.x-.058*s*uBand.w-uBand.y*2.*s*c, side = max(smoothstep(.3,.85,abs(s)),uRear*smoothstep(-.2,-.8,c)), w = uBand.z*(1.+.5*s*c), blur = .02+soft+.55*uBand.z;
    float band = (smoothstep(-w-blur,-w+blur*.6,e)-smoothstep(w-blur*.6,w+blur,e))*side;
    // For a lens that looks down: the window again, straight above.
    float x = (s+.5*c)*length(d.xz)+.12;
    band = max(band,uLamp.w*smoothstep(.6,.8,d.y)*(smoothstep(-.1-blur,-.1+blur*.6,x)-smoothstep(.1-blur*.6,.1+blur,x)));
    float streak = .93+.07*sin(c*61.+s*47.+3.*sin(c*23.));
    vec3 light = uBand.w*streak*(band*mix(vec3(.045,.28,.72),vec3(.09,.41,1.65),band*band)+vec3(.007,.04,.11)*side*exp(-pow((e+.13)/.07,2.)));
    // White: a ring high above and two tall boxes beside the lens. The finer the bend of the metal, the softer they get.
    float w1 = .024+soft, w2 = .03+soft, k = .3/(.3+soft), front = smoothstep(-.1,.5,c);
    float ring = exp(-pow((d.y-uLamp.z)/w1,2.))*(.3+.7*smoothstep(-.4,.9,c-.6*s));
    float tube = front*(smoothstep(.17-w2,.17+w2,s)*smoothstep(.3+w2,.3-w2,s)+.6*smoothstep(-.36-w2,-.36+w2,s)*smoothstep(-.27+w2,-.27-w2,s))*smoothstep(-.3,.05,d.y)*smoothstep(.85,.5,d.y);
    float rear = exp(-pow((d.y-.4+.25*c)/(.03+soft),2.))*smoothstep(.1,-.6,c)*smoothstep(-.9,.1,s);
    light += uLamp.x*vec3(.88,.95,1.)*(2.8*max(.09/(.09+soft),.5)*ring+2.4*k*tube+1.2*k*rear);
    // Grey: a soft card high on the side, a low one opposite, and the dim room behind the lens.
    light += uLamp.y*vec3(.8,.9,1.)*(.95*smoothstep(.31,.5,d.y+.5*min(c,.03))*smoothstep(1.05,.75,d.y)*smoothstep(.3,-.6,s)+.13*smoothstep(.17,.02,abs(d.y-.02))*smoothstep(.1,.8,s)+(.045+.21*smoothstep(-.4,.9,d.y))*smoothstep(.1,.9,c)+.012*(1.+up));
    // An edge as fine as a hair always finds something white.
    light += uLamp.x*vec3(.9,.96,1.)*1.5*smoothstep(.16,.38,soft)*smoothstep(.08,.4,abs(s)+.35*up)*smoothstep(-.35,.25,c);
    return light;
}
/** `far` is the whole way to the eye: ripples too fine to be seen are flat. */
vec3 water(vec2 p, float far) {
    vec2 g = .75*(texture(uNoise,p*vec2(.027,.019)+uSwim*vec2(.0031,.0047)).rg-.5)+.4*(texture(uNoise,p*vec2(.071,.053)-uSwim*vec2(.0053,-.0037)).gr-.5)+.1*(texture(uNoise,p*.23+uSwim*.011).rg-.5);
    g *= .2*uCalm*smoothstep(12.,2.,far);
    for (int i = 0; i < 8; i++) {
        vec4 r = uRipple[i];
        if (r.w == 0.) continue;
        vec2 q = p-r.xy;
        float l = length(q)+1e-3, x = l-.62*r.z;
        g += q/l*r.w*sin(26.*x)*exp(-22.*x*x-.9*r.z)*smoothstep(0.,.12,l);
    }
    return normalize(vec3(g.x,1.,g.y));
}
float fresnel(float c) {
    return .02+.98*pow(1.-clamp(c,0.,1.),5.);
}
/** What comes back from the open air: the studio, or the studio in the water. */
vec3 open(vec3 p, vec3 d, float soft) {
    if (d.y > 0.) return studio(d,soft);
    float far = p.y/max(-d.y,.02);
    vec3 n = normalize(mix(vec3(0.,1.,0.),water(p.xz+d.xz*far,2.*far+distance(p,uEyeAt)),.4)), r = reflect(d,n);
    r.y = abs(r.y);
    return studio(r,soft+.02)*fresnel(dot(-d,n));
}
vec3 metal(vec3 F0, vec3 d, vec3 n) {
    return mix(F0,vec3(1.),pow(1.-clamp(dot(-d,n),0.,1.),5.));
}
vec3 sight(vec2 uv) {
    return normalize(uLook*vec3((uv*2.-1.)*uTan,1.));
}
vec3 slant(vec3 p, float e) {
    const vec2 k = vec2(1.,-1.);
    return normalize(k.xyy*coarse(p+k.xyy*e)+k.yyx*coarse(p+k.yyx*e)+k.yxy*coarse(p+k.yxy*e)+k.xxx*coarse(p+k.xxx*e)+1e-7);
}
/** Second sight, on the grid alone. */
float glance(vec3 o, vec3 d) {
    vec2 c = crate(o,d);
    float t = max(c.x,.03);
    for (int i = 0; i < 34 && t < c.y; i++) {
        float h = coarse(o+d*t)-.006;
        if (h < .004 && t > .07) return t;
        t += max(h*.9,.012);
    }
    return 99.;
}
float gFar; // how far away is what the mirror shows
/** Light that a mirror at p sends back along d: the metal once more, or the open studio. */
vec3 back(vec3 p, vec3 d, float soft) {
    float t = gFar = glance(p,d);
    if (t > 50.) return open(p,d,soft);
    vec3 q = p+d*t, n = slant(q,.03);
    return metal(MERCURY,d,n)*open(q,reflect(d,n),soft+.03);
}
