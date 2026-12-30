in vec3 position;
uniform float uWall;
out vec3 vAt;
flat out float vStands;
// Two quads: the floor, and the wall that closes it.
void main() {
    vStands = position.z;
    vAt = position.z > .5 ? vec3(position.x*60.,position.y*30.+30.,-uWall) : vec3(position.x*60.,0.,mix(-uWall,30.,position.y*.5+.5));
    gl_Position = clip(vAt);
}
