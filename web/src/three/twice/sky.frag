precision highp float;
uniform vec3 cameraPosition;
uniform mat4 uUnproject;
uniform vec2 uRes;
out vec4 frag;
void main() {
    vec4 q = uUnproject*vec4(gl_FragCoord.xy/uRes*2.-1.,1.,1.);
    vec3 d = normalize(q.xyz/q.w-cameraPosition);
    d.y *= uMirror;
    vec2 c = air(EYE,d,400.);
    frag = vec4(c,(c.x+c.y)/40.,.0025);
}
