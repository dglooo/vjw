// What is left of the person under the ash: charcoal with fire in its cracks. It has no weight and no delay.
precision highp float;
uniform mat4 viewMatrix, projectionMatrix;
in vec3 position;
out vec3 vP;
out vec2 vUv;
out float vDepth;
void main() {
    vec2 uv = position.xy+.5;
    vec4 m = textureLod(uRelief,uv,0.);
    vP = point(uv,m.r)-vec3(0.,0.,.006);
    vUv = uv;
    vec4 e = viewMatrix*vec4(vP,1.);
    vDepth = -e.z;
    gl_Position = projectionMatrix*e;
}
