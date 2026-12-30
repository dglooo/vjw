// ПОДО ЛЬДОМ · spray at the feet of the slabs and red vapour behind them: soft sheets facing the lens.
uniform vec4 uFoot[6]; // x, z, half width, how much
uniform float uAir;
in vec3 position;
out vec2 vLocal;
out vec3 vAt;
flat out vec4 vKind;
vec4 dice(float i) { return fract(sin(vec4(i*12.99,i*78.23,i*37.72,i*51.47))*vec4(43758.55,22578.15,19642.35,31415.93)); }
void main() {
    float i = float(gl_InstanceID);
    vec4 f = uFoot[gl_InstanceID%6], r = dice(i+1.);
    bool low = r.w < .55;
    float life = fract(uAir*(low ? .35 : .09)*(.7+.6*r.z)+r.y), size = low ? .35+1.15*life+.5*r.x : 1.6+2.6*life+r.x;
    vec3 p = vec3(f.x+f.z*2.*(r.x-.5)*1.15,low ? size*.42*(.6+.5*life) : .7+2.2*life,f.y+(low ? .55 : -1.3)+.8*(r.z-.5));
    vAt = p+uLook[0]*position.x*size*(low ? 1.25 : 1.5)+uLook[1]*position.y*size;
    vLocal = position.xy;
    vKind = vec4(r.xy*7.,f.w*smoothstep(0.,.15,life)*smoothstep(1.,.45,life)*(low ? 1. : 2.2),low ? 1. : 0.);
    gl_Position = f.w <= 0. ? vec4(2.,2.,2.,1.) : onto(seen(vAt));
}
