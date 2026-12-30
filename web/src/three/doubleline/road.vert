in vec3 position;
out vec3 vP, vST;
void main() {
    vST = position;
    vP = deck(position.x,position.y,position.z);
    gl_Position = projectionMatrix * viewMatrix * vec4(vP,1.);
}
