in vec3 position;
out vec3 vWorld;
void main() { vWorld = vec3(position.x*400.,uWater,position.y*400.); gl_Position = uView*vec4(vWorld,1.); }
