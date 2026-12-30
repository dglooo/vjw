// Fine rain, blown aside; the last ones are drops that fall from the needles on a hat.
precision highp float;
precision highp int;
uniform vec3 uDrip;
uniform float uFlow, uWet;
in vec3 position;
out vec3 vAt;
out float vZ;
vec4 hash4(float n) { return fract(sin(vec4(n,n+1.,n+2.,n+3.)*vec4(12.9898,78.233,37.719,4.581))*43758.5453); }
void main() {
    vec4 h = hash4(float(gl_InstanceID)*1.37+1.);
    vec3 size = vec3(26.,15.,30.), wind = normalize(vec3(.24,-1.,.1)), mid = uEyeAt+uLook[2]*13.;
    vec3 p = mod(h.xyz*size+wind*uFlow*(8.+4.*h.w)-mid,size)-.5*size+mid;
    float len = .09+.13*h.w, power = uWet*(.4+.6*h.w);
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
    p += wind*len*position.y+across*(.0011+.00045*d)*position.x;
    vec3 e = (p-uEyeAt)*uLook;
    vZ = 1./max(e.z,.05);
    vAt = vec3(position.xy,power*glow(-v)*(.25+.75*lit(p,.6))*uRed*smoothstep(3.,7.,d)*exp(-.05*d));
    gl_Position = p.y < 0. || power <= 0. || e.z < 2. ? vec4(2.,2.,2.,1.) : vec4(e.xy/uTan,0.,e.z);
}
