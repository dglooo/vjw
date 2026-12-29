precision highp float;
uniform mat4 projectionMatrix, viewMatrix;
uniform float uDrive, uPart;
in vec3 position, normal;
out vec3 P, N;
out vec2 local;

void main() {
  P = position;
  N = normal;
  local = position.xz;
  float r = length(local);
  if (uPart < 2.) {
    float t = clamp((r - .26) / .47, 0., 1.);
    P.y += uDrive * (1. - .86 * smoothstep(0., 1., t));
    if (uPart > .5) N.xz += uDrive * 10.98 * t * (1.-t) * N.y * normalize(local);
  } else if (uPart < 3.) {
    P.y += uDrive * .14 * (1.-smoothstep(.735,.845,r));
  } else if (uPart > 4.5) {
    float a = (float(gl_InstanceID)+.21)*6.2831853/12.;
    P.xz += .948*vec2(sin(a),cos(a));
  }
  gl_Position = projectionMatrix * viewMatrix * vec4(P,1.);
}
