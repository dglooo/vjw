precision highp float;
uniform mat4 modelViewMatrix, projectionMatrix;
in vec3 position, normal;
in vec4 centre, extent, turn;
out vec3 vPoint;
out vec2 vFace, vCast;
flat out vec3 vNormal, vAxis;
flat out vec2 vBlock;

vec3 rotate(vec3 v) {
    return v + 2.*cross(turn.xyz,cross(turn.xyz,v)+turn.w*v);
}

vec2 plane(vec3 p) {
    return abs(normal.x)>.5 ? p.zy : abs(normal.y)>.5 ? p.xz : p.xy;
}

void main() {
    vec3 p = position*extent.xyz;
    vPoint = centre.xyz+rotate(p);
    vFace = plane(position)+.5;
    vCast = plane(p)+fract(float(gl_InstanceID)*vec2(.75487,.56984))*31.;
    vNormal = rotate(normal);
    vAxis = normal;
    vBlock = vec2(centre.w,extent.w);
    gl_Position = projectionMatrix*modelViewMatrix*vec4(vPoint,1.);
}
