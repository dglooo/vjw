precision highp float;
uniform mat4 projectionMatrix, viewMatrix;
uniform float uLayer;
in vec3 position;
out vec3 vPoint;
out vec2 vFilm;
void main() {
  vec3 p = position;
  if (uLayer < 1.5) {
    vec2 f = p.xy;
    float z = -1810.;
    if (uLayer > .5) {
      // Lift the near roots and crown toward the viewer. The two jambs and
      // their footing stay aligned to the world-space hinge.
      float edge = smoothstep(232.,625.,abs(f.x-855.));
      z = edge*(192.+103.*sin(f.x*.012)+41.*cos(f.y*.013));
      z += 132.*edge*smoothstep(486.,900.,f.y);
      float foot = 1320.-1320.*323.5/max(f.y-470.5,14.);
      z = max(z,foot+14.);
    }
    p = vec3((f-vec2(836.,470.5))*vec2(1.,-1.)*(1.-z/1320.),z);
    vFilm = f;
  } else vFilm = vec2(0.);
  vPoint = p;
  gl_Position = projectionMatrix*viewMatrix*vec4(p,1.);
}
