precision highp float;
uniform mat4 modelViewMatrix,projectionMatrix;
uniform float uFlow,uClock,uOpen,uPressure,uFlutter,uStroke;
in vec3 position,normal;
in vec2 surface;
out vec3 vP,vN;
out float vKind;
void main() {
  vec3 p=position;
  if(surface.x==1.) {
    float wind=.034*sin(uFlow*2.+p.x+.61*p.z);
    p.x+=surface.y*(wind+.022*uFlutter*sin(9.*p.z+uClock*8.));
  }
  if(surface.x==4.) {
    float h=p.y;
    p.x+=.017*h*sin(.91*uClock);
    float hem=surface.y*(1.-smoothstep(.06,1.3,h));
    p.z+=hem*(.54+.57*uOpen+uStroke*uPressure)*sin(uFlow*4.+p.x*26.+p.y*3.);
    p.x+=hem*sin(uFlow*1.83+h*6.)*(.39+.33*uOpen);
  }
  vP=p;vN=normal;vKind=surface.x;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}
