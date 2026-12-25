precision highp float;
in vec3 position;
uniform float uSlice;
uniform mat4 projectionMatrix, viewMatrix;
out vec2 vCut;
void main() {
    vCut = position.xy;
    gl_Position = projectionMatrix*viewMatrix*vec4(position.x,uSlice,position.y,1.);
}
