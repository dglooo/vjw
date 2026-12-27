precision highp float;
uniform mat4 projectionMatrix, viewMatrix;
in vec3 position, normal;
in vec4 cell, gaps;
out vec3 vLocal, vNormal;
flat out vec4 vCell, vGaps;
flat out float vShaft;

void main() {
    vLocal = position;
    vShaft = float(position.y < -.5);
    if (vShaft > .5) vLocal.y = mix(-.137, -cell.y-1., -position.y-1.);
    vNormal = normal;
    vCell = cell;
    vGaps = gaps;
    gl_Position = projectionMatrix * viewMatrix * vec4(cell.xyz + vLocal, 1.);
}
