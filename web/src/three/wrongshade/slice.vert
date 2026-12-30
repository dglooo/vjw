in vec3 position;
out vec3 vAt;
void main() { vAt = position.x*uSlice[0]+position.y*uSlice[1]+position.z*uSlice[2]; gl_Position = clip(vAt); }
