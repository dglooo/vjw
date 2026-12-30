precision highp float;
in vec3 position;
out vec3 vAt;
void main() { vAt = vec3(position.x*9.,0.,position.y*7.-2.); gl_Position = lens(vAt); }
