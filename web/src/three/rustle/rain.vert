precision highp float;
uniform mat4 viewMatrix, projectionMatrix;
uniform vec3 cameraPosition;
uniform float uFlow, uStreak, uRain, uFlutter;
in vec3 position;
out vec2 vUv;
out float vPower, vDepth;
void main() {
    vec4 h = hash4(float(gl_InstanceID)+1.);
    vec3 size = vec3(30.,17.,30.), wind = normalize(vec3(.2,-1.,.06));
    vec3 home = h.xyz*size+wind*uFlow*(8.+5.*h.w);
    vec3 p = mod(home-cameraPosition,size)-.5*size+cameraPosition;
    float len = .035+uStreak*(.8+.5*h.w);
    vec3 v = normalize(cameraPosition-p), across = normalize(cross(wind,v));
    float d = distance(cameraPosition,p);
    p += wind*len*position.y+across*(.0022+.00045*d)*position.x;
    vUv = position.xy;
    vec4 e = viewMatrix*vec4(p,1.);
    vDepth = -e.z;
    float lit = pow(max(0.,-dot(v,uKey)),3.);
    vPower = uRain*uGlow*(.05+.5*lit)*(.35+.65*h.w)*smoothstep(1.2,3.5,d)*exp(-.09*d)*(1.+.8*uFlutter);
    gl_Position = p.y<0. ? vec4(2.,2.,2.,1.) : projectionMatrix*e;
}
