// RIDGELINE_FOREST
precision highp float;
uniform mat4 modelViewMatrix, projectionMatrix;
uniform float uWind;
uniform float uClock;
in vec3 position;
in vec2 aLight;
#ifdef SPRUCE
in vec4 aRoot, aCrown;
#endif
out vec4 vWood;
void main() {
  vec3 p = position;
  float shade = aLight.x, wet = 0., rim = aLight.y;
#ifdef SPRUCE
  float c = cos(aCrown.x), s = sin(aCrown.x);
  p.xz = mat2(c,s,-s,c) * p.xz * aCrown.y;
  p.y += 1.;
  float wind = sin(uClock*1.22 + aRoot.x*.47 + .45*aCrown.x);
  p.x += p.y*p.y * (.064*(aCrown.w-.5) + (.009+.012*uWind)*wind);
  shade *= .49 + .78*aCrown.w;
  wet = aLight.y * (.19 + .94*aCrown.w) * (.67 + .33*sin(9.*aCrown.x+position.y*47.));
  p = aRoot.xyz + p*aRoot.w;
  rim = aCrown.z;
#endif
#ifdef CLOSE
  float side = -sign(p.z);
  p.z = -abs(p.z);
  p.y += .008*p.x*sin(uClock*.94+side*3.1) + .012*p.x*uWind;
  p.x = side * (-p.z*.5*projectionMatrix[1][1]/projectionMatrix[0][0] - p.x);
  wet = aLight.y;
#endif
  vWood = vec4(shade,wet,rim,-p.z);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
}
