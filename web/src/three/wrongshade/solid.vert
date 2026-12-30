// A shadow that stood up: the outline of a plate with thickness, on the frame (uO; uU, uV, uW).
in vec3 position;
uniform vec3 uO, uU, uV, uW;
out vec3 vAt, vSkin;
void main() {
    vAt = uO+uU*position.x+uV*position.y+uW*position.z;
    vSkin = position*vec3(length(uU),length(uV),length(uW));
    gl_Position = clip(vAt);
}
