// The lens, and the light that is missing behind the people. Every group has a lamp of its own, high behind it, and a pane that it stands in.
uniform vec3 uEyeAt, uFocus;
uniform mat3 uLook;
uniform vec2 uTan;
uniform sampler2D uCast, uPlan; // the people as their lamps see them, one channel a group; the trunks from above
uniform vec3 uLamp[LAMPS];
uniform vec4 uStand[LAMPS]; // which way the pane faces (x, z), where it is along that, 1 / its distance from the lamp
uniform vec4 uPane[LAMPS]; // its middle across and up, 1 / half of its width and height
uniform vec4 uDark[LAMPS]; // how dark, how far the shadow reaches (m), how fast it goes soft, how far it is pulled aside
uniform vec4 uGlow; // where the mist is brightest, and how narrow that is
uniform vec4 uAir; // how thick, how much thicker over the water and up to which height; how black the bodies themselves are
uniform float uRed;
vec2 pane(int i, vec3 x, float s) {
    vec2 n = uStand[i].xy;
    return vec2(dot(x.xz,vec2(-n.y,n.x))-uPane[i].x+uDark[i].w*s,x.y-uPane[i].y)*uPane[i].zw*.5+.5;
}
/** What of a group is in the way at this place of its pane, seen with an edge as soft as `soft` metres. Its picture ends at the sides, not at the top. */
float cover(int i, vec2 at, float soft) { return textureLod(uCast,at,log2(max(1.,soft*uPane[i].z*512.)))[i]*step(abs(at.x-.5),.5); }
/** How much of its light is missing at p: sharp and black close to the body, wide and thin further on. In the mist it does not reach as far as on the water. */
float shadow(int i, vec3 p, float far) {
    vec3 d = p-uLamp[i];
    float k = dot(d.xz,uStand[i].xy)*uStand[i].w;
    if (k <= 1. || uDark[i].x <= 0.) return 0.;
    float s = (1.-1./k)*length(d);
    return uDark[i].x*exp(-s/(uDark[i].y*far))*smoothstep(0.,1.5,s)*cover(i,pane(i,max(uLamp[i]+d/k,vec3(-1e4,.04,-1e4)),s),uDark[i].z*s);
}
float lit(vec3 p, float far) {
    float l = 1.;
    for (int i=0; i<LAMPS; i++) l *= 1.-shadow(i,p,far);
    return l;
}
/** Red light that the mist sends to the lens from this direction. */
float glow(vec3 d) {
    float a = acos(clamp(dot(d,uGlow.xyz),-1.,1.));
    return .05+.95*exp(-pow(a*uGlow.w,1.7));
}
vec4 kept(float light, float above, vec3 p) { // light, over the water?, out of focus (> 0: in front), 1/z
    float z = dot(p-uEyeAt,uLook[2]);
    return vec4(light,above,clamp(uFocus.y*(uFocus.x/z-1.),-uFocus.z,uFocus.z),1./max(z,.03));
}
