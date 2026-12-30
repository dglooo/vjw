precision highp float;
uniform mat4 modelViewMatrix,projectionMatrix;
uniform float uClock,uFlow,uFlutter,uStroke;
uniform vec2 uRes;
in vec3 position,normal;
in float station;
out vec3 vSpore;
void main(){
  float seed=fract(float(gl_VertexID)*.7231);
  float age=fract(.13*uFlow+seed);
  float gust=uFlutter*uStroke;
  float a=uFlow*(1.+seed)+position.x;
  vec3 p=position+normal*(8.-8.*age);
  p.xz+=vec2(sin(a+gust*.18),cos(a*.8))*(.6+age);
  vec4 eye=modelViewMatrix*vec4(p,1.);
  gl_Position=projectionMatrix*eye;
  gl_PointSize=clamp((.084+.13*seed)*uRes.y/max(1.,-eye.z),1.,13.);
  float fade=smoothstep(.0,.18,age)*(1.-smoothstep(.73,1.,age));
  vSpore=vec3(station,2.*a+uClock,fade*(.21+.53*gust)*smoothstep(1.,5.,-eye.z));
}
