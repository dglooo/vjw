// МЕРКАБА · the light in the open seam: one torn sheet along the cut, always turned to the lens.
in vec3 position;
out vec2 vAt;
out vec3 vStar;
void main() {
    vec3 up = normalize(cross(normalize(uEye),uAlong));
    float near = min(length(uEye)/7.,1.);
    vAt = vec2(position.x*2.35,position.y*.62);
    vStar = uAlong*vAt.x;
    gl_Position = uView*vec4(vStar+up*vAt.y*near,1.);
}
