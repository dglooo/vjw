// Fine rain, blown aside; the last ones are drops that fall from the needles on a hat.
precision highp float;
precision highp int;
uniform vec3 uDrip;
uniform vec2 uGust; // what the giant pushes away as he comes up: how far it has been blown at the lens, and how fast
uniform float uFlow, uWet;
in vec3 position;
out vec3 vAt;
out float vZ;
vec4 hash4(float n) { return fract(sin(vec4(n,n+1.,n+2.,n+3.)*vec4(12.9898,78.233,37.719,4.581))*43758.5453); }
void main() {
    vec4 h = hash4(float(gl_InstanceID)*1.37+1.);
    vec3 size = vec3(26.,15.,30.), wind = normalize(vec3(.24,-1.,.1)), mid = uEyeAt+uLook[2]*13.;
    vec3 away = vec3(0.,.14,1.), p = mod(h.xyz*size+wind*uFlow*(8.+4.*h.w)+away*uGust.x-mid,size)-.5*size+mid;
    float len = (.09+.13*h.w)*(1.+.12*uGust.y), power = uWet*(.4+.6*h.w)*(1.+.09*uGust.y);
    wind = normalize(wind*10.+away*uGust.y);
    if (gl_InstanceID >= RAIN) {
        h = hash4(float(gl_InstanceID)*1.37+uDrip.x*7.);
        float t = uDrip.y+.05*h.w;
        p = uEyeAt+uLook*vec3((h.x-.5)*9.,0.,3.+10.*h.z);
        p.y = 2.+5.*h.y-4.9*t*t;
        wind = vec3(0.,-1.,0.);
        len = .03+.16*t;
        power = 3.4*uDrip.z*step(t,1.1);
    }
    vec3 v = normalize(uEyeAt-p), across = normalize(cross(wind,v));
    float d = distance(uEyeAt,p);
    bool off = power <= 0. || p.y < len || dot(p-uEyeAt,uLook[2]) < 2.+len; // the whole streak or nothing of it
    p += wind*len*position.y+across*(.0011+.00045*d)*position.x;
    vec3 e = (p-uEyeAt)*uLook;
    vZ = 1./max(e.z,.05);
    vAt = vec3(position.xy,power*glow(-v)*(.25+.75*lit(p,.6))*uRed*smoothstep(3.+.2*uGust.y,7.+.5*uGust.y,d)*exp(-.05*d));
    gl_Position = off ? vec4(2.,2.,2.,1.) : vec4(e.xy/uTan,0.,e.z);
}
