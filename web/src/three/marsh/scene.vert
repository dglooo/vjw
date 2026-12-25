precision highp float;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
uniform float uMirror, uFlow, uClock, uPressure;
in vec3 position;
in vec2 uv;
out vec3 vPoint;
out vec2 vFilm;

void main() {
    vFilm = uv;
    vPoint = (modelMatrix*vec4(position,1.)).xyz;
    #ifdef RUSHES
        vPoint.x += max(vPoint.y,0.)*(.015*sin(.83*uFlow+.007*position.z)+.017*uPressure);
    #endif
    gl_Position = projectionMatrix*viewMatrix*vec4(vPoint.x,uMirror*vPoint.y,vPoint.z,1.);
}
