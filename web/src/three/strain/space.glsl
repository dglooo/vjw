// НАТЯЖЕНИЕ · the lens, the hard light from the side, and the poses of the rings.
#define N 40
#define MANY 12
#define HOOKS 24
uniform vec3 uEyeAt;
uniform mat3 uLook; // right, up, ahead
uniform vec2 uTan, uRes, uFocus; // focus: distance, blur far away in px
uniform vec4 uRing[HOOKS], uTurn[HOOKS]; // middle and radius; turn
const vec3 KEY = vec3(.745,.6,.29), WHITE = vec3(.86,.835,.79), HOT = vec3(1.,.27,.035);
vec3 turn(vec4 q, vec3 v) { return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
vec3 seen(vec3 p) { return (p-uEyeAt)*uLook; }
vec4 onto(vec3 s) { return vec4(s.xy/uTan,1.0002*s.z-.04,s.z); }
// The fraction of k says at which rim of the band it is tied.
vec3 hook(float k, float a) {
    int i = int(k);
    float r = uRing[i].w;
    return uRing[i].xyz+turn(uTurn[i],vec3(cos(a)*r,sin(a)*r,(fract(k)-.5)*.66*clamp(r/2.2,.42,1.4)));
}
float blur(float z) { return uFocus.y*abs(z-uFocus.x)/max(z,.05); }
vec4 dice(float i) { return fract(sin(vec4(i*12.99,i*78.23,i*37.72,i*51.47))*vec4(43758.55,22578.15,19642.35,31415.93)); }
/** The thread is lit across, not along: it shines when it lies square to the light. */
vec2 fibre(vec3 t, vec3 v) {
    float a = dot(t,KEY), b = dot(t,normalize(KEY+v));
    return vec2(sqrt(max(0.,1.-a*a)),pow(max(0.,1.-b*b),22.));
}
