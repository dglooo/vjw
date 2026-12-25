precision highp float;
precision highp int;
uniform int uRole;
in vec3 vLight;
in float vGlint;
out vec4 outColor;
void main() {
    vec3 c = vLight;
    if (uRole!=0) {
        vec2 p = 4.25*(gl_PointCoord-.5);
        float r = dot(p,p);
        float core = 1.-smoothstep(.31,1.26,r);
        float beam = exp(-3.5*abs(p.y)-.52*abs(p.x));
        c *= 1.09*core+.24*exp(-.7*r)+.61*vGlint*beam*(1.-smoothstep(1.5,2.12,abs(p.x)));
    }
    outColor = vec4(c,1.);
}
