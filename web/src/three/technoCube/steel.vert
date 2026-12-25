precision highp float;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
in mat4 instanceMatrix;
in vec3 position, normal;
in float finish;
centroid out vec3 vPoint, vNormal, vStock;
flat out float vFinish;
void main() {
    mat4 frame = modelMatrix*instanceMatrix;
    vPoint = (frame*vec4(position,1.)).xyz;
    vNormal = normalize(mat3(frame)*normal);
    vStock = position;
    vFinish = finish;
    gl_Position = projectionMatrix*viewMatrix*vec4(vPoint,1.);
}
