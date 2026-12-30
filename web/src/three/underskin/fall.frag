// One step of free motion: inertia, weight, air, the suck of wet cloth on skin, and the shocks of the kicks.
precision highp float;
precision highp int;
uniform highp sampler2D uWas; // the step before
uniform float uDt, uClock, uDamp, uCling, uWeight, uFree;
uniform vec4 uWind, uWave[4]; // wind and its turbulence; centre, age, force
uniform float uReset;
out vec4 frag;

vec3 air(vec3 p) {
    vec3 q = p*.38+vec3(.7,.2,1.1)*uClock;
    vec3 a = vec3(sin(q.y*2.1+q.z),sin(q.z*1.7+q.x*1.3),sin(q.x*1.9+q.y*1.1));
    vec3 b = vec3(sin(q.z*4.3+a.y*2.),sin(q.x*3.9+a.z*2.),sin(q.y*4.7+a.x*2.));
    return uWind.xyz*(1.+.45*a.x*b.y)+uWind.w*(a+.6*b);
}
void main() {
    ivec2 c = ivec2(gl_FragCoord.xy), top = GRID-1;
    vec2 rest = flat_(vec2(c));
    if (uReset>.5) {
        // Hung by hand: a little slack, already creased.
        vec2 k = rest*vec2(.98,.93);
        frag = vec4(k.x,k.y+LIFT,.2*sin(k.y*4.1+sin(k.x*.6)*1.5)+.13*sin(k.y*7.3-k.x*.9)+.1*sin(k.x*2.3),0.);
        return;
    }
    vec3 p = at(c), v = (p-texelFetch(uWas,c,0).xyz)/uDt;
    vec3 du = at(min(c+ivec2(2,0),top))-at(max(c-ivec2(2,0),ivec2(0)));
    vec3 dv = at(min(c+ivec2(0,2),top))-at(max(c-ivec2(0,2),ivec2(0)));
    vec3 n = normalize(cross(du,dv)+vec3(0.,0.,1e-6)), rel = air(p)-v, drag;
    v += (1.-exp(-uDt*2.6))*dot(rel,n)*n+(1.-exp(-uDt*.12))*rel;
    v.y -= uWeight*uDt;
    vec4 skin = flesh(p,drag);
    // Wet cloth sucks onto skin. In front of the body it only ever goes back, never around a finger.
    v -= mix(vec3(0.,0.,1.),skin.xyz,uFree)*uCling*smoothstep(1.1,.1,skin.w)*uDt;
    for (int i=0; i<4; i++) {
        // The shock leaves the point of impact, crosses the whole sheet and dies in the knots.
        vec2 to = p.xy-uWave[i].xy;
        float r = length(to), age = uWave[i].z, x = (r-WAVE*age)/.8;
        v.z += uWave[i].w*exp(-x*x)*exp(-1.1*age)*uDt*(1.-2.*x*x*.4);
    }
    v *= exp(-uDamp*uDt);
    float speed = length(v);
    v *= min(1.,34./max(speed,1e-3));
    frag = vec4(p+v*uDt,0.);
}
