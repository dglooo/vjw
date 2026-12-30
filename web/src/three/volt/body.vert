precision highp float;
uniform vec4 uCard; // metres for one picture (aside, up), and where its corner is
uniform vec4 uStand; // where the axis of the body stands (x, z), its turn
in vec3 position;
out vec2 vUv;
out vec3 vAt;
void main() {
    vUv = position.xy*.5+.5;
    vAt = vec3(uStand.x,0.,uStand.y)+spun(vec3(vUv*uCard.xy+uCard.zw,0.),uStand.z);
    gl_Position = lens(vAt);
}
