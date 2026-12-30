// Tiny pines on the shore, for the scale.
precision highp float;
uniform mat4 viewMatrix, projectionMatrix;
uniform vec3 cameraPosition;
uniform float uFlip;
in vec3 position;
in vec2 aSeat;
out vec3 vCell;
out float vZ;
void main() {
    vec4 h = hash4(aSeat.y*3.3+1.), g = hash4(aSeat.y*7.1+5.);
    float a = 3.14159*(1.5+1.04*(h.x-.5)), r = 30.+46.*h.y*h.y; // a shore behind the head and on both sides of it
    if (aSeat.y > 150.) { a = 6.28318*h.x; r = 58.+60.*h.y; }
    vec3 p = vec3(r*1.25*cos(a),0.,r*sin(a)), e = p-cameraPosition, side = normalize(vec3(-e.z,0.,e.x));
    float tall = 3.4+3.4*g.x*g.x;
    p += side*position.x*tall*.52+vec3(0.,position.y*tall*(uFlip > .5 ? -1. : 1.),0.);
    vCell = vec3(position.x*2.,position.y,h.z);
    vec4 q = viewMatrix*vec4(p,1.);
    vZ = -q.z;
    gl_Position = p.z < .35*length(p.xz) ? projectionMatrix*q : vec4(2.,2.,2.,1.); // none on our side, where the lens goes
}
