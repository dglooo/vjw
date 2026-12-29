precision highp float;
in vec3 position, normal;
in vec4 root;
in float lean;
uniform mat4 modelViewMatrix, projectionMatrix;
uniform float uDepth, uHeight;
out vec3 vWorld, vLocal, vN, vFace;
flat out float vLean;
void main() {
  vLocal = position;
  vFace = normal;
  vLean = lean;
  vec3 p = vec3(root.x, 0., root.y);
  vec3 t = vec3(root.z, 0., root.w);
  vec3 across = vec3(t.z, 0., -t.x);
  float s = sin(lean), c = cos(lean);
  vec3 top = c * vec3(0.,1.,0.) + s * t;
  vec3 front = c * t - s * vec3(0.,1.,0.);
  mat3 basis = mat3(across, top, front);
  vN = basis * normal;
#ifdef FLOOR
  p = position.xzy;
#elif defined(FOOT)
  p += across * position.x * 1.32 + t * (position.y * 1.74 + s * .37);
#elif defined(GLINT)
  p += top * uHeight - front * (.5 * uDepth);
  p += position * 1.45;
#else
  p += basis * (position + .5 * vec3(0.,uHeight,-uDepth));
#ifdef SHADOW
  p.xz += p.y * vec2(1.34, 2.17);
  p.y = 0.;
#endif
#endif
  vWorld = p;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
}
