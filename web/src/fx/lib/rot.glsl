// #include <rot> (VeeJay Wizard, own, 2026). Credit: VeeJay Wizard. Rotations, angles in radians; in 3D right-handed
// (counter-clockwise seen from the axis tip).
// rot2(a): turns a 2D point counter-clockwise by a: uv = rot2(a) * uv (p.xz = rot2(a) * p.xz spins p about y).
mat2 rot2(float a) {
    float c = cos(a), s = sin(a);
    return mat2(c, s, -s, c);
}
// rotAxis(axis, a): the matrix that turns by a about the unit vector axis (Rodrigues): p = rotAxis(axis, a) * p.
mat3 rotAxis(vec3 k, float a) {
    float c = cos(a), s = sin(a);
    return mat3(c) + (1.0 - c) * outerProduct(k, k) + s * mat3(0.0, k.z, -k.y, -k.z, 0.0, k.x, k.y, -k.x, 0.0);
}
// quat(axis, a): the unit quaternion (xyz, w) of a turn by a about the unit vector axis.
vec4 quat(vec3 k, float a) {
    return vec4(k * sin(0.5 * a), cos(0.5 * a));
}
// qmul(a, b): the turn b, then the turn a, as one quaternion.
vec4 qmul(vec4 a, vec4 b) {
    return vec4(a.w * b.xyz + b.w * a.xyz + cross(a.xyz, b.xyz), a.w * b.w - dot(a.xyz, b.xyz));
}
// qrot(q, v): v turned by the unit quaternion q.
vec3 qrot(vec4 q, vec3 v) {
    return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v);
}
