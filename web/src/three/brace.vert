precision highp float;
uniform mat4 projectionMatrix;
in mat4 instanceMatrix;
in vec3 position, normal;
out vec2 vUv, vSteel;
out vec3 vEye;
flat out vec3 vNormal;
flat out vec2 vStrip;
flat out float vSide;

void main() {
    vec3 p = (instanceMatrix * vec4(position, 1.)).xyz;
    vec3 size = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
    vec3 coord = position * size;
    vNormal = normalize(mat3(instanceMatrix) * normal);
    vSide = abs(normal.y) + .65 * abs(normal.x);
    vEye = -p;
    vUv = abs(normal.x) > .5 ? position.yz : (abs(normal.y) > .5 ? position.xz : position.xy);
    vSteel = abs(normal.x) > .5 ? coord.yz : (abs(normal.y) > .5 ? coord.xz : coord.xy);
    vSteel += float(gl_InstanceID) * vec2(39., 137.);
    // Reflections of the long softboxes, placed separately for each cut.
    const vec2 strip[8] = vec2[8](
        vec2(.058,.62), vec2(.035,.39), vec2(.566,.88), vec2(.084,.81),
        vec2(.041,.98), vec2(.63,.42), vec2(.49,.34), vec2(.24,.21)
    );
    vStrip = strip[gl_InstanceID];
    gl_Position = projectionMatrix * vec4(p, 1.);
}
