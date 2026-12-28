precision highp float;
uniform mat4 projectionMatrix;
in vec3 position, normal, metal;
in vec4 root, tip;
out vec3 vEye;
out vec2 vCut;
flat out vec3 vNormal;
flat out vec4 vFace;

void main() {
    vec3 axis = tip.xyz - root.xyz;
    vec3 x = normalize(axis);
    vec3 side = normalize(cross(-root.xyz, x));
    vec3 y = side * cos(tip.w) + cross(x, side) * sin(tip.w);
    mat3 frame = mat3(x, y, cross(x, y));
    vec3 size = vec3(length(axis), root.ww);
    vNormal = normalize(frame * (normal / size));
    vEye = -(root.xyz + frame * (position * size));
    vCut = abs(position.yz) / vec2(1., .74);
    vFace = vec4(metal.xy, step(0., metal.z * normal.y), step(0., normal.x));
    gl_Position = projectionMatrix * vec4(-vEye, 1.);
}
