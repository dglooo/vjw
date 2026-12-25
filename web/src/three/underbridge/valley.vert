uniform mat4 modelViewMatrix, projectionMatrix;
in vec3 position;
in float water;
out vec3 vPoint;
out float vWater;
void main() {
  vec3 p = position;
  vWater = water;
  vPoint = p;
  if (water>0.) p.y += water*.33*waves(p.xz-source).x;
  gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.);
}
