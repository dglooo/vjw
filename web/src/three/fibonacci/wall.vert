in vec3 position; // turn, number, 0
out vec3 vPos, vN, vT;
out vec4 vL; // lattice, growth, angle
uniform vec2 uFold; // whole arms flown past, so that the folds travel with the scales
void main() {
    float a = position.x*TAU, m = position.y, t = (m-N0)*uCoil.x, c = cos(a), s = sin(a);
    vec2 h = horn(t), d = horn(t+.01)-h;
    vPos = vec3(h.x*c,h.x*s,h.y);
    vT = normalize(vec3(d.x*c,d.x*s,d.y));
    vN = normalize(cross(vT,vec3(-s,c,0.)));
    // A point of the wall between the whole numbers: 13 and 21 are the arms the eye sees.
    float y = m-uCoil.y, x = (a-uCoil.w*(m-N0))/TAU-uCoil.z;
    vL = vec4(vec2(-21.*x+.02128624*y,13.*x+.03444185*y)+uFold,t,a);
    gl_Position = lens(vPos);
}
