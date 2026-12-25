precision highp float;
in vec4 vDrop;
out vec4 frag;
void main() {
  vec2 uv = gl_PointCoord-.5;
  uv.x = (uv.x+uv.y*vDrop.z)/vDrop.y;
  float streak = exp(-10.*dot(uv,uv));
  frag = vec4(mix(vec3(.49,.71,.86),vec3(.89,.85,.77),vDrop.w)*streak*vDrop.x,0.);
}
