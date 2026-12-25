precision highp float;
uniform mat4 modelViewMatrix, projectionMatrix;
uniform float uClock, uFlow, uFlutter, uSnare;
in vec3 position, cloth;
out vec3 vP, vCloth;
void main() {
  float k = cloth.x;
  vec3 p = position;
  if (k>=2.) {
    float t = cloth.z, phase = 2.55*uFlow-5.*t+.64*k;
    float flick = sin(24.*uClock-21.*t+cloth.y*3.+k);
    float pull = sin(phase)+.43*cos(phase*2.13);
    p.x += t*t*(6.*pull+uFlutter*(4.4+2.86*flick)+2.68*uSnare);
    p.y += t*t*(1.56*pull*pull+uFlutter*(3.3+1.64*flick));
    p.z += t*(3.69*sin(phase+.27)+.98*flick*uFlutter);
  }
  vP = p;
  vCloth = cloth;
  gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.);
}
