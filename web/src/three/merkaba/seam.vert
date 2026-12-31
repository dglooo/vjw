// МЕРКАБА · the light in the open seam: one torn sheet along the cut, always turned to the lens.
in vec3 position;
out vec2 vAt;
out vec3 vStar;
uniform float uPart;
void main() {
    vec3 up = normalize(cross(normalize(uEye),uAlong));
    vAt = vec2(position.x*2.35,position.y*.62);
    vStar = uAlong*vAt.x;
    vec3 w = vStar+up*vAt.y+normalize(uEye)*.0;
    gl_Position = uView*vec4(w,1.);
}
