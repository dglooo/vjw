precision highp float;
uniform mat4 projectionMatrix, viewMatrix;
uniform float uClock,uFlow,uWind,uTurn,uFog,uFlutter;
in vec3 position;
in vec2 uv;
out float vRed;

void main() {
  vec3 p=position;
  float tip=uv.x*uv.y;
  float wind=(.41+.69*uWind+.71*uTurn)*sin(2.07*uClock+p.x*.026+p.y*.019+p.z*.03);
  p.x+=tip*(wind+2.7*sin(.61*uFlow+.004*p.z));
  p.y+=abs(tip)*(wind+.53*sin(2.38*uFlow+.051*p.x));
  float d=smoothstep(80.,2940.,-position.z);
  float veil=1.-smoothstep(0.,970.,abs(p.y)*1900./(1900.-p.z));
  vRed=(.094+.038*uv.x+.59*d*(.41+.59*uFog))*(.43+.57*veil);
  vRed+=tip*.016*wind+.013*uFlutter*uv.x;
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}
