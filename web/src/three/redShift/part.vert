precision highp float;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
uniform float uStroke;
in vec3 position, normal;
in vec2 slot;
out vec3 vLocal, vWorld, vNormal;
out float vSlot;
void main(){
    vLocal = position + vec3(0., slot.x*uStroke, 0.);
    vWorld = (modelMatrix*vec4(vLocal,1.)).xyz;
    vNormal = normal;
    vSlot = slot.y;
    gl_Position = projectionMatrix * viewMatrix * vec4(vWorld,1.);
}
