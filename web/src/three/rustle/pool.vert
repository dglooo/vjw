precision highp float;
uniform mat4 viewMatrix, projectionMatrix;
uniform vec3 cameraPosition;
in vec3 position;
out vec3 vP;
out float vDepth;
void main() {
    vP = vec3(position.x*320.,0.,position.y*320.);
    vec4 e = viewMatrix*vec4(vP,1.);
    vDepth = -e.z;
    gl_Position = projectionMatrix*e;
}
