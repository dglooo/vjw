precision highp float;
uniform mat4 projectionMatrix, viewMatrix;
in vec3 position;
in vec2 uv;
out vec2 vFilm;
out vec3 vPoint;
void main() {
  vFilm=uv;
  vPoint=position;
  gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
}
