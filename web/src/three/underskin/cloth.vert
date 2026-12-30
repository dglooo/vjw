precision highp float;
precision highp int;
uniform highp sampler2D uPlace;
uniform mat4 viewMatrix, projectionMatrix;
uniform float uMirror;
uniform vec4 uWindow; // the part of the sheet that this mesh covers
in vec3 position;
out vec2 vUv;
out vec3 vP;
out float vDepth;

vec3 at(ivec2 c) { return texelFetch(uPlace,clamp(c,ivec2(0),GRID-1),0).xyz; }
vec4 cubic(float f) {
    float g = 1.-f;
    return vec4(g*g*g,4.-6.*f*f+3.*f*f*f,4.-6.*g*g+3.*g*g*g,f*f*f)/6.;
}
void main() {
    vUv = uWindow.xy+uWindow.zw*position.xy;
    vec2 g = vUv*vec2(GRID-1);
    ivec2 i = ivec2(floor(g));
    vec4 x = cubic(g.x-float(i.x)), y = cubic(g.y-float(i.y));
    vec3 p = vec3(0.);
    for (int k=0; k<4; k++) for (int j=0; j<4; j++) p += x[j]*y[k]*at(i+ivec2(j-1,k-1));
    vP = p;
    vec4 e = viewMatrix*vec4(p.x,p.y*uMirror,p.z,1.);
    vDepth = -e.z;
    gl_Position = projectionMatrix*e;
}
