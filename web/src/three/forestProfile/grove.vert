precision highp float;
uniform mat4 projectionMatrix, viewMatrix;
uniform float uMirror, uClock, uFlow, uStroke, uPressure, uFlutter;
in vec3 position;
in vec2 uv;
in vec3 wood;
out vec3 vPoint;
out vec2 vFilm, vEdge;

void main() {
    vPoint = position;
    vFilm = uv;
    vEdge = wood.yz;
    float beat = uPressure*uStroke;
    float gust = sin(.83*uFlow+.005*uv.y+.003*uv.x+.0009*position.z);
    float rustle = sin(3.31*uClock+.047*uv.x+.013*uv.y);
    float sway = wood.x*(.73+.88*beat);
    vPoint.x += sway*(2.29*gust+.63*rustle*uFlutter);
    vPoint.y += sway*(.67*rustle-1.85*beat+.51*gust);
    gl_Position = projectionMatrix*viewMatrix*vec4(vPoint.x,uMirror*vPoint.y,vPoint.z,1.);
}
